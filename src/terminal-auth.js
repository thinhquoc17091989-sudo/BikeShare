// @doppel:begin block=terminal-auth req=R9,R10,R11 design=bike-share
import { createHmac, timingSafeEqual } from 'node:crypto';

const WINDOW_MS = 60_000;

/** Canonical text a terminal signs. */
export function signingString({ method, path, timestamp, nonce, body }) {
  return [method, path, timestamp, nonce, body].join('\n');
}

/** HMAC-SHA256 signature (hex) a terminal sends with its request. */
export function sign(key, parts) {
  return createHmac('sha256', key).update(signingString(parts)).digest('hex');
}

export class TerminalAuth {
  /**
   * @param {object} opts
   * @param {object} [opts.env] where terminal keys live: TERMINAL_KEY_<id>
   * @param {() => number} [opts.now] clock in ms
   */
  constructor({ env = process.env, now = () => Date.now() } = {}) {
    this.env = env;
    this.now = now;
    this.seen = new Map(); // `${terminalId}:${nonce}` -> timestamp
  }

  // @doppel:req R11 -- terminal keys come from the environment only
  keyFor(terminalId) {
    if (typeof terminalId !== 'string' || !/^[A-Za-z0-9_-]+$/.test(terminalId)) return undefined;
    return this.env[`TERMINAL_KEY_${terminalId}`] || undefined;
  }

  /** @returns {{ok: true} | {ok: false, reason: string}} */
  verify({ terminalId, method, path, timestamp, nonce, body, signature }) {
    // @doppel:req R9,R10 -- unsigned or wrongly signed requests are refused
    const key = this.keyFor(terminalId);
    if (!key) return { ok: false, reason: 'unknown terminal' };
    if (typeof signature !== 'string' || !/^[0-9a-f]{64}$/i.test(signature)) return { ok: false, reason: 'missing or malformed signature' };
    if (typeof timestamp !== 'string' || typeof nonce !== 'string' || !nonce) return { ok: false, reason: 'missing timestamp or nonce' };
    const expected = Buffer.from(sign(key, { method, path, timestamp, nonce, body }), 'hex');
    const given = Buffer.from(signature, 'hex');
    if (!timingSafeEqual(expected, given)) return { ok: false, reason: 'bad signature' };

    // @doppel:req R10 -- older than 60 seconds is refused
    const t = Number(timestamp);
    const now = this.now();
    if (!Number.isFinite(t) || Math.abs(now - t) > WINDOW_MS) return { ok: false, reason: 'stale timestamp' };

    // @doppel:req R10 -- a nonce already seen within the window is a replay
    for (const [k, ts] of this.seen) if (now - ts > WINDOW_MS) this.seen.delete(k);
    const id = `${terminalId}:${nonce}`;
    if (this.seen.has(id)) return { ok: false, reason: 'replayed nonce' };
    this.seen.set(id, t);
    return { ok: true };
  }
}
// @doppel:end block=terminal-auth
