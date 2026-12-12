// @doppel:begin block=technician-auth req=R12,R13 design=bike-share/access
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const SESSION_MS = 8 * 60 * 60 * 1000;
const KEY_LENGTH = 32;
const PREFIX = 'TECHNICIAN_';

/** Salted scrypt hash in the form `<salt hex>:<hash hex>`, as stored in the environment. */
export function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  return `${salt}:${scryptSync(password, salt, KEY_LENGTH).toString('hex')}`;
}

export class TechnicianAuth {
  /**
   * @param {object} opts
   * @param {object} [opts.env] accounts live in TECHNICIAN_<name> = `<salt hex>:<hash hex>`
   * @param {() => number} [opts.now] clock in ms
   */
  constructor({ env = process.env, now = () => Date.now() } = {}) {
    this.env = env;
    this.now = now;
    this.sessions = new Map(); // token -> { name, expires }
  }

  // @doppel:req R12 -- accounts come from the environment, passwords only as salted hashes
  #stored(name) {
    if (typeof name !== 'string' || !/^[A-Za-z0-9_-]+$/.test(name)) return undefined;
    const value = this.env[`${PREFIX}${name}`];
    return typeof value === 'string' && /^[0-9a-f]+:[0-9a-f]+$/i.test(value) ? value : undefined;
  }

  /**
   * Checks name and password and opens a session.
   * @returns {{ok: true, session: string, name: string} | {ok: false, reason: string}}
   */
  // @doppel:req R12 -- a correct login opens an 8 hour session with a random token
  login(name, password) {
    const stored = this.#stored(name);
    // Hash even for an unknown name so timing does not reveal which names exist.
    const [salt, hash] = (stored ?? `00:${'00'.repeat(KEY_LENGTH)}`).split(':');
    const given = scryptSync(typeof password === 'string' ? password : '', salt, KEY_LENGTH);
    const expected = Buffer.from(hash, 'hex');
    const match = expected.length === given.length && timingSafeEqual(expected, given);
    if (!stored || typeof password !== 'string' || !match) return { ok: false, reason: 'unknown name or wrong password' };
    const session = randomBytes(32).toString('hex');
    this.sessions.set(session, { name, expires: this.now() + SESSION_MS });
    return { ok: true, session, name };
  }

  /**
   * Says whether a presented session is valid and whose it is.
   * @returns {{ok: true, name: string} | {ok: false, reason: string}}
   */
  // @doppel:req R13 -- a missing, unknown or expired session is refused
  check(session) {
    if (typeof session !== 'string' || !session) return { ok: false, reason: 'no session' };
    const s = this.sessions.get(session);
    if (!s) return { ok: false, reason: 'unknown session' };
    if (this.now() >= s.expires) {
      this.sessions.delete(session);
      return { ok: false, reason: 'session expired' };
    }
    return { ok: true, name: s.name };
  }
}
// @doppel:end block=technician-auth
