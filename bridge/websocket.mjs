import { randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import {
  BRIDGE_VERSION, BridgeError, HOST, INTERACTION_CAPABILITIES, MAX_FRAME_BYTES, SOCKET_PATH,
  browserMessage, requestId as requestIdSchema, validated,
} from './protocol.mjs';
import { SelectionQueue } from './queue.mjs';

const PAIR_TTL_MS = 10 * 60_000;
const RESUME_TTL_MS = 5 * 60_000;

function makeToken() {
  return randomBytes(24).toString('base64url');
}

function sameToken(expected, actual) {
  return Boolean(expected && actual && expected.length === actual.length && timingSafeEqual(Buffer.from(expected), Buffer.from(actual)));
}

export async function startWebSocketBridge({ port, extensionId, onPair = () => {} }) {
  const queue = new SelectionQueue();
  const pairing = { token: makeToken(), expiresAt: Date.now() + PAIR_TTL_MS };
  let resumeToken = null;
  let disconnectedAt = null;
  let currentSocket = null;
  const origin = `chrome-extension://${extensionId}`;
  const sockets = new WebSocketServer({ noServer: true, maxPayload: MAX_FRAME_BYTES, perMessageDeflate: false });
  const http = createServer((_request, response) => response.writeHead(404).end());

  http.on('upgrade', (request, socket, head) => {
    if (request.headers.origin !== origin || request.headers.host !== `${HOST}:${http.address().port}` || request.url !== SOCKET_PATH) {
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
      return;
    }
    if (sockets.clients.size >= 2) {
      socket.end('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
      return;
    }
    sockets.handleUpgrade(request, socket, head, connection => sockets.emit('connection', connection));
  });

  sockets.on('connection', socket => {
    const deadline = setTimeout(() => socket.close(1008, 'Pairing timed out'), 3000);
    const send = event => {
      if (socket.readyState !== WebSocket.OPEN) return false;
      if (socket.bufferedAmount > MAX_FRAME_BYTES * 4) {
        socket.terminate();
        return false;
      }
      socket.send(JSON.stringify(event), () => {});
      return true;
    };

    socket.on('error', () => socket.terminate());
    socket.on('close', () => {
      clearTimeout(deadline);
      if (socket === currentSocket) {
        currentSocket = null;
        disconnectedAt = Date.now();
        queue.disconnect();
      }
    });
    socket.on('message', (data, isBinary) => {
      let requestId;
      try {
        if (isBinary) throw new BridgeError('INVALID_PAYLOAD', 'WebSocket messages must be JSON text');
        let raw;
        try {
          raw = JSON.parse(data.toString('utf8'));
        } catch {
          throw new BridgeError('INVALID_PAYLOAD', 'Invalid JSON');
        }
        if (socket === currentSocket) {
          requestId = requestIdSchema.safeParse(raw?.requestId).data;
        }
        const message = validated(browserMessage, raw);
        if (socket !== currentSocket) {
          if (message.type !== 'hello' || currentSocket) throw new BridgeError('PAIR_REQUIRED', 'Pairing or resume is required');
          if (Boolean(message.pairingToken) === Boolean(message.resumeToken)) {
            throw new BridgeError('PAIR_REQUIRED', 'Provide exactly one pairing or resume token');
          }
          if (message.pairingToken) {
            if (Date.now() >= pairing.expiresAt || !sameToken(pairing.token, message.pairingToken)) {
              throw new BridgeError('PAIR_REQUIRED', 'Pairing token is invalid or expired');
            }
            pairing.token = null;
            resumeToken = makeToken();
            onPair();
          } else if (!disconnectedAt || Date.now() - disconnectedAt >= RESUME_TTL_MS || !sameToken(resumeToken, message.resumeToken)) {
            throw new BridgeError('PAIR_REQUIRED', 'Resume token is invalid or expired');
          }

          currentSocket = socket;
          disconnectedAt = null;
          clearTimeout(deadline);
          const capabilities = INTERACTION_CAPABILITIES.filter(name => message.capabilities?.includes(name));
          send({ bridgeVersion: BRIDGE_VERSION, type: 'hello.ok', sessionId: queue.sessionId, resumeToken, capabilities });
          queue.connect(send, capabilities);
        } else if (message.type === 'hello' || message.sessionId !== queue.sessionId) {
          throw new BridgeError('SESSION_MISMATCH', 'The message must belong to the paired session');
        } else if (message.type === 'ping') {
          send({ bridgeVersion: BRIDGE_VERSION, type: 'pong', sessionId: queue.sessionId });
        } else {
          queue.browserEvent(message);
        }
      } catch (error) {
        const failure = error instanceof BridgeError ? error : new BridgeError('INTERNAL_ERROR', 'The bridge could not handle the message');
        const scope = socket === currentSocket ? { sessionId: queue.sessionId } : {};
        send({
          bridgeVersion: BRIDGE_VERSION, type: 'error', code: failure.code, message: failure.message, ...scope,
          ...(requestId ? { requestId } : {}),
        });
        if (socket !== currentSocket) socket.close(1008, 'Pairing failed');
      }
    });
  });

  http.listen({ host: HOST, port });
  await once(http, 'listening');
  const clock = setInterval(() => {
    if (disconnectedAt !== null && Date.now() - disconnectedAt >= RESUME_TTL_MS) {
      queue.close();
      queue.sessionId = randomUUID();
      resumeToken = null;
      disconnectedAt = null;
    }
    queue.sweep();
  }, 1000);

  return {
    port: http.address().port,
    getPairing() {
      if (resumeToken !== null) throw new BridgeError('PAIR_IN_USE', 'The bridge already has a paired session or is waiting for it to resume');
      if (!pairing.token || Date.now() >= pairing.expiresAt) {
        pairing.token = makeToken();
        pairing.expiresAt = Date.now() + PAIR_TTL_MS;
      }
      return { ...pairing };
    },
    queue,
    async close() {
      clearInterval(clock);
      queue.close();
      for (const socket of sockets.clients) socket.terminate();
      sockets.close();
      await new Promise(resolve => http.close(resolve));
    },
  };
}
