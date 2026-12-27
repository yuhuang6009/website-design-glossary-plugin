import { randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { once } from 'node:events';
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { CONTROL_MAX_BYTES, CONTROL_PATH, CONTROL_VERSION, controlFile } from './control.mjs';
import { BridgeError, HOST, readArgs, sendArgs, validated, waitArgs } from './protocol.mjs';
import { startWebSocketBridge } from './websocket.mjs';

function authorized(header, token) {
  const expected = `Bearer ${token}`;
  return typeof header === 'string' && /^Bearer [A-Za-z0-9_-]{32}$/.test(header) &&
    timingSafeEqual(Buffer.from(header), Buffer.from(expected));
}

function readPayload(request) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    request.on('data', chunk => {
      size += chunk.length;
      if (size <= CONTROL_MAX_BYTES) chunks.push(chunk);
      else request.destroy();
    });
    request.once('error', reject);
    request.once('close', () => reject(new Error('Control request closed')));
    request.once('end', () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch { reject(new BridgeError('INVALID_PAYLOAD', 'Invalid control message')); }
    });
  });
}

async function startDaemon(port, stateDir, extensionId) {
  if (!Number.isInteger(port) || port < 1 || port > 65535 || !stateDir || !/^[a-p]{32}$/.test(extensionId ?? '')) {
    throw new Error('Invalid daemon configuration');
  }
  mkdirSync(stateDir, { recursive: true, mode: 0o700 });
  const bootId = randomUUID();
  const token = randomBytes(24).toString('base64url');
  const pairingFile = join(stateDir, `bridge-${port}.json`);
  const rendezvous = controlFile(stateDir, port);

  function publish(file, data) {
    const stage = `${file}.${bootId}.tmp`;
    try {
      writeFileSync(stage, JSON.stringify({ bootId, pid: process.pid, ...data }), { flag: 'wx', mode: 0o600 });
      renameSync(stage, file);
    } finally {
      rmSync(stage, { force: true });
    }
  }

  function removeOwned(file) {
    try {
      if (JSON.parse(readFileSync(file, 'utf8')).bootId === bootId) rmSync(file, { force: true });
    } catch {
      // State files may already have been consumed or replaced by a later daemon.
    }
  }

  // The WebSocket bind arbitrates concurrent daemon starts before any file is published.
  const bridge = await startWebSocketBridge({ port, extensionId, onPair: () => removeOwned(pairingFile) });
  const methods = new Map([
    ['status', () => ({ version: CONTROL_VERSION, pid: process.pid, port, extensionId })],
    ['pair-code', () => {
      const pairing = bridge.getPairing();
      publish(pairingFile, pairing);
      return { token: pairing.token };
    }],
    ['wait_for_selection', (args, signal) => bridge.queue.waitForSelection(validated(waitArgs, args), signal)],
    ['read_selection', args => bridge.queue.readSelection(validated(readArgs, args))],
    ['send_answer', args => bridge.queue.sendAnswer(validated(sendArgs, args))],
  ]);
  const control = createServer(async (request, response) => {
    if (request.method !== 'POST' || request.url !== CONTROL_PATH || request.headers.origin !== undefined ||
        request.headers.host !== `${HOST}:${control.address().port}` || !authorized(request.headers.authorization, token)) {
      response.writeHead(403, { connection: 'close' }).end();
      return;
    }
    const cancelled = new AbortController();
    response.once('close', () => cancelled.abort());
    let result;
    try {
      const data = await readPayload(request);
      cancelled.signal.throwIfAborted();
      if (data?.action === 'stop') {
        response.once('finish', () => { void stop(); });
        result = { ok: true, value: { stopped: true } };
      } else {
        const method = methods.get(data?.action);
        if (!method) throw new BridgeError('INVALID_PAYLOAD', 'Unknown control operation');
        result = { ok: true, value: await method(data.args, cancelled.signal) };
      }
    } catch (error) {
      if (cancelled.signal.aborted || response.destroyed) return;
      result = error instanceof BridgeError ? { ok: false, code: error.code, message: error.message }
        : { ok: false, code: 'INTERNAL_ERROR', message: 'The daemon could not complete the operation' };
    }
    response.writeHead(200, { 'content-type': 'application/json', connection: 'close' }).end(JSON.stringify(result));
  });

  let stopping;
  function stop() {
    if (stopping) return stopping;
    stopping = Promise.resolve().then(async () => {
      removeOwned(rendezvous);
      removeOwned(pairingFile);
      const closed = new Promise(resolve => control.close(resolve));
      control.closeAllConnections();
      await bridge.close();
      await closed;
    });
    return stopping;
  }

  try {
    control.listen({ host: HOST, port: 0 });
    await once(control, 'listening');
    publish(pairingFile, bridge.getPairing());
    publish(rendezvous, { version: CONTROL_VERSION, port, controlPort: control.address().port, token });
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);
  } catch (error) {
    await stop();
    throw error;
  }
}

startDaemon(Number(process.argv[2]), process.argv[3], process.argv[4]).catch(error => {
  if (error.code !== 'EADDRINUSE') process.exitCode = 1;
});
