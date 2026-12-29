import { randomUUID } from 'node:crypto';
import { BRIDGE_VERSION, BridgeError, MAX_FRAME_BYTES } from './protocol.mjs';

const MAX_ENTRIES = 64;
const RETAIN_MS = 5 * 60_000;

export class SelectionQueue {
  constructor({ now = Date.now, leaseMs = 120_000, requestTtlMs = 10 * 60_000 } = {}) {
    this.now = now;
    this.leaseMs = leaseMs;
    this.requestTtlMs = requestTtlMs;
    this.sessionId = randomUUID();
    this.entries = new Map();
    this.send = null;
    this.capabilities = [];
    this.waiter = null;
  }

  connect(send, capabilities = []) {
    this.sweep();
    this.send = send;
    this.capabilities = capabilities;
    for (const entry of this.entries.values()) {
      this.sendStatus(entry);
      if (entry.state === 'answered' && !entry.acknowledged) this.deliver(entry);
    }
  }

  disconnect() {
    this.send = null;
    this.capabilities = [];
    this.waiter?.finish({ state: 'browser_offline' });
  }

  close() {
    this.disconnect();
    this.entries.clear();
  }

  browserEvent({ type, requestId, request, parent, answerId }) {
    this.sweep();
    if (type === 'request.submit') {
      if (requestId !== request.id) throw new BridgeError('REQUEST_ID_MISMATCH', 'Envelope and request IDs differ');
      const signature = JSON.stringify({ request, parent });
      const previous = this.entries.get(requestId);
      if (previous) {
        if (previous.signature !== signature) throw new BridgeError('REQUEST_CONFLICT', 'A changed request needs a new ID');
        this.sendStatus(previous);
        if (previous.state === 'answered' && !previous.acknowledged) this.deliver(previous);
        return;
      }
      if (parent) this.validateParent(parent, request.selection.page);
      if (this.entries.size >= MAX_ENTRIES) throw new BridgeError('QUEUE_FULL', 'The local bridge queue is full');
      const entry = { request, parent, signature, state: 'queued', expiresAt: this.now() + this.requestTtlMs };
      this.entries.set(requestId, entry);
      this.sendStatus(entry);
      this.wakeWaiter();
      return;
    }

    const entry = this.entryFor(requestId);
    if (type === 'request.cancel') {
      if (entry.state === 'queued' || entry.state === 'claimed' || (entry.state === 'answered' && !entry.acknowledged)) {
        this.complete(entry, 'cancelled');
      } else {
        this.sendStatus(entry);
      }
      return;
    }
    if (entry.state !== 'answered' || entry.answerId !== answerId) {
      throw new BridgeError('ANSWER_ID_MISMATCH', 'No matching answer to acknowledge');
    }
    entry.acknowledged = true;
    this.sendStatus(entry);
  }

  waitForSelection({ timeoutMs = 20_000 }, signal) {
    this.sweep();
    signal?.throwIfAborted();
    if (!this.send) return { state: 'browser_offline' };
    if (this.waiter) throw new BridgeError('WAIT_IN_PROGRESS', 'The Agent is already waiting for a selection');
    const entry = this.claimNext();
    if (entry) return this.claimResult(entry);
    if (timeoutMs === 0) return { state: 'timeout' };
    return new Promise((resolve, reject) => {
      const finish = (result, error) => {
        clearTimeout(timer);
        signal?.removeEventListener('abort', abort);
        this.waiter = null;
        if (error) reject(error);
        else resolve(result);
      };
      const abort = () => finish(undefined, signal.reason);
      const timer = setTimeout(() => finish({ state: 'timeout' }), timeoutMs);
      this.waiter = { finish };
      signal?.addEventListener('abort', abort, { once: true });
    });
  }

  readSelection({ requestId, claimId }) {
    this.sweep();
    const entry = this.entryFor(requestId);
    this.requireClaim(entry, claimId);
    this.renewLease(entry);
    return this.claimResult(entry);
  }

  sendAnswer({ requestId, claimId, answerId, answer, interaction }) {
    this.sweep();
    if (answer.requestId !== requestId) throw new BridgeError('REQUEST_ID_MISMATCH', 'Answer and request IDs differ');
    const entry = this.entryFor(requestId);
    const signature = JSON.stringify({ answer, interaction });
    if (entry.state === 'answered' && entry.claimId === claimId) {
      if (entry.answerId !== answerId || entry.answerSignature !== signature) {
        throw new BridgeError('ANSWER_CONFLICT', 'A different answer was already accepted');
      }
      return this.acceptedResult(entry);
    }

    this.requireClaim(entry, claimId);
    const scope = answer.suggestedTermEntry?.scope;
    const page = entry.request.selection.page;
    if ((scope?.site !== undefined && scope.site !== page.siteId) || (scope?.route !== undefined && scope.route !== page.hashRoute)) {
      throw new BridgeError('INVALID_PAYLOAD', 'Proposed term scope must match the claimed selection');
    }
    const message = {
      bridgeVersion: BRIDGE_VERSION, type: 'answer.ready', sessionId: this.sessionId, requestId, answerId, answer, interaction,
    };
    if (Buffer.byteLength(JSON.stringify(message)) > MAX_FRAME_BYTES) {
      throw new BridgeError('INVALID_PAYLOAD', 'Answer exceeds the WebSocket size limit');
    }
    entry.answerId = answerId;
    entry.answerSignature = signature;
    entry.answerMessage = message;
    entry.offeredCapabilities = new Set();
    entry.acknowledged = false;
    this.complete(entry, 'answered');
    this.deliver(entry);
    return this.acceptedResult(entry);
  }

  sweep() {
    const now = this.now();
    for (const [id, entry] of this.entries) {
      if (entry.removeAt !== undefined) {
        if (now >= entry.removeAt) this.entries.delete(id);
      } else if (now >= entry.expiresAt) {
        this.complete(entry, 'expired');
      } else if (entry.state === 'claimed' && now >= entry.leaseExpiresAt) {
        entry.state = 'queued';
        entry.claimId = undefined;
        this.sendStatus(entry);
      }
    }
    this.wakeWaiter();
  }

  entryFor(requestId) {
    const entry = this.entries.get(requestId);
    if (!entry) throw new BridgeError('REQUEST_CLOSED', 'The request is no longer available');
    return entry;
  }

  validateParent(parent, page) {
    const capability = parent.choiceId ? 'choices' : 'followUp';
    if (!this.capabilities.includes(capability)) {
      throw new BridgeError('CAPABILITY_UNAVAILABLE', 'The browser did not negotiate this interaction');
    }
    const entry = this.entries.get(parent.requestId);
    if (entry?.state !== 'answered' || entry.answerId !== parent.answerId || !entry.offeredCapabilities.has(capability)) {
      throw new BridgeError('PARENT_INVALID', 'The parent answer is unavailable for this interaction');
    }
    const originalPage = entry.request.selection.page;
    const samePage = page.origin === originalPage.origin && page.siteId === originalPage.siteId && page.hashRoute === originalPage.hashRoute;
    const { choices, followUp } = entry.answerMessage.interaction;
    const matches = parent.choiceId ? choices?.some(choice => choice.choiceId === parent.choiceId) : followUp?.followUpId === parent.followUpId;
    if (!samePage || !matches) throw new BridgeError('PARENT_INVALID', 'The interaction does not match the parent answer or page');
  }

  requireClaim(entry, claimId) {
    if (entry.state !== 'queued' && entry.state !== 'claimed') {
      throw new BridgeError('REQUEST_CLOSED', `The request is ${entry.state}`);
    }
    if (entry.state !== 'claimed' || entry.claimId !== claimId) {
      throw new BridgeError('CLAIM_INVALID', 'The selection must be claimed by this Agent');
    }
  }

  renewLease(entry) {
    entry.leaseExpiresAt = Math.min(entry.expiresAt, this.now() + this.leaseMs);
  }

  claimNext() {
    for (const entry of this.entries.values()) {
      if (entry.state !== 'queued') continue;
      entry.state = 'claimed';
      entry.claimId = randomUUID();
      this.renewLease(entry);
      this.sendStatus(entry);
      return entry;
    }
    return null;
  }

  wakeWaiter() {
    if (!this.waiter || !this.send) return;
    const entry = this.claimNext();
    if (entry) this.waiter.finish(this.claimResult(entry));
  }

  complete(entry, state) {
    entry.state = state;
    entry.removeAt = this.now() + RETAIN_MS;
    if (state !== 'answered') {
      entry.answerMessage = undefined;
      entry.answerSignature = undefined;
    }
    this.sendStatus(entry);
  }

  sendStatus(entry) {
    this.send?.({
      bridgeVersion: BRIDGE_VERSION,
      type: 'request.status',
      sessionId: this.sessionId,
      requestId: entry.request.id,
      state: entry.state,
    });
  }

  deliver(entry) {
    if (!this.send) return;
    const { interaction, ...message } = entry.answerMessage;
    const visible = Object.fromEntries(this.capabilities.filter(name => interaction?.[name]).map(name => [name, interaction[name]]));
    const offered = Object.keys(visible);
    if (offered.length) message.interaction = visible;
    if (this.send(message) === false) return;
    for (const name of offered) entry.offeredCapabilities.add(name);
  }

  claimResult(entry) {
    return {
      state: 'claimed', sessionId: this.sessionId, requestId: entry.request.id, claimId: entry.claimId,
      leaseExpiresAt: new Date(entry.leaseExpiresAt).toISOString(), request: entry.request, capabilities: this.capabilities,
      ...(entry.parent === undefined ? {} : { parent: entry.parent }),
    };
  }

  acceptedResult(entry) {
    return { state: 'accepted', answerId: entry.answerId, delivery: entry.acknowledged ? 'acknowledged' : 'pending' };
  }
}
