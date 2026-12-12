// @doppel:begin block=http-api req=R2,R3,R6,R7,R8,R9,R10,R11,R12,R13,R14,R15,R16,R17 design=bike-share
import http from 'node:http';
import https from 'node:https';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DockNetwork } from './dock-network.js';
import { Maintenance } from './maintenance.js';
import { Reservations } from './reservations.js';
import { ReservationSettings } from './reservation-settings.js';
import { Billing } from './billing.js';
import { RideService } from './ride-service.js';
import { TerminalAuth } from './terminal-auth.js';
import { TechnicianAuth } from './technician-auth.js';

const PUBLIC_DIR = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };

/** Builds every part and wires them together. */
export function buildApp({ gateway, now } = {}) {
  const maintenance = new Maintenance(now ? { now } : {});
  const dockNetwork = new DockNetwork({ onOutOfOrder: (d, s) => maintenance.slotOutOfOrder(d, s) });
  maintenance.attach({
    resetSlot: (d, s) => dockNetwork.resetSlot(d, s),
    bikeFixed: (b) => dockNetwork.bikeFixed(b),
  });
  const reservationSettings = new ReservationSettings({ dockNetwork });
  const reservations = new Reservations({ dockNetwork, now, reservationSettings });
  const billing = new Billing(gateway ? { gateway } : {});
  const rideService = new RideService({ dockNetwork, reservations, billing, now });
  return { maintenance, dockNetwork, reservations, reservationSettings, billing, rideService };
}

function send(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}

async function readRaw(req) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 100_000) throw new Error('body too large');
  }
  return raw;
}

function parseJson(raw) {
  if (!raw) return {};
  const value = JSON.parse(raw);
  if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new Error('body must be an object');
  return value;
}

// @doppel:req R6,R9,R11,R15 -- routes the dock terminals call; signed and HTTPS only
const TERMINAL_ROUTES = new Set(['POST /api/unlock', 'POST /api/return', 'POST /api/reset', 'POST /api/reports', 'POST /api/battery']);

// @doppel:req R15 -- a battery level is a number from 0 to 100
const isBattery = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100;

// @doppel:req R13 -- the technician session travels as a bearer token; no valid session means 401
function technicianFrom(req, technicianAuth) {
  const m = /^Bearer (\S+)$/.exec(req.headers.authorization ?? '');
  return technicianAuth.check(m?.[1]);
}

const isStr = (v) => typeof v === 'string' && v.length > 0;

async function serveStatic(pathname, res) {
  const rel = pathname === '/' ? 'index.html' : pathname.slice(1);
  const file = normalize(join(PUBLIC_DIR, rel));
  if (!file.startsWith(PUBLIC_DIR)) return send(res, 404, { error: 'not found' });
  try {
    const data = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    res.end(data);
  } catch {
    send(res, 404, { error: 'not found' });
  }
}

/**
 * Request handler. Terminal routes need a request over TLS and a valid signature.
 * isSecure can be replaced in tests; by default it checks the socket is TLS.
 */
export function createHandler(app = buildApp(), { auth = new TerminalAuth(), technicianAuth = new TechnicianAuth(), isSecure = (req) => Boolean(req.socket.encrypted) } = {}) {
  const { maintenance, dockNetwork, reservations, reservationSettings, rideService } = app;
  return async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      const path = url.pathname;
      const route = `${req.method} ${path}`;

      // @doppel:req R17 -- read, set and clear a dock's reservation minutes; set and clear need a technician session
      const minutesRoute = /^\/api\/docks\/([^/]+)\/reservation-minutes$/.exec(path);
      if (minutesRoute) {
        const dockId = decodeURIComponent(minutesRoute[1]);
        if (req.method === 'GET') {
          return dockNetwork.hasDock(dockId)
            ? send(res, 200, { dockId, minutes: reservationSettings.get(dockId) })
            : send(res, 404, { error: 'unknown dock' });
        }
        if (req.method === 'PUT' || req.method === 'DELETE') {
          const tech = technicianFrom(req, technicianAuth);
          if (!tech.ok) return send(res, 401, { error: tech.reason });
          if (req.method === 'DELETE') {
            const r = reservationSettings.clear(dockId);
            return r.ok ? send(res, 200, { dockId, minutes: r.minutes }) : send(res, 404, { error: r.reason });
          }
          const body = parseJson(await readRaw(req));
          if (!dockNetwork.hasDock(dockId)) return send(res, 404, { error: 'unknown dock' });
          const r = reservationSettings.set(dockId, body.minutes);
          return r.ok ? send(res, 200, { dockId, minutes: r.minutes }) : send(res, 400, { error: r.reason });
        }
      }

      // @doppel:req R8 -- dock status for the status page
      if (route === 'GET /api/docks') return send(res, 200, dockNetwork.status());
      if (req.method === 'GET' && path.startsWith('/api/docks/')) {
        const status = dockNetwork.status(decodeURIComponent(path.slice('/api/docks/'.length)));
        return status ? send(res, 200, status) : send(res, 404, { error: 'unknown dock' });
      }
      // @doppel:req R12 -- technician login: name and password for a session
      if (route === 'POST /api/technician/login') {
        const body = parseJson(await readRaw(req));
        const r = technicianAuth.login(body.name, body.password);
        return r.ok ? send(res, 200, { session: r.session, name: r.name }) : send(res, 401, { error: r.reason });
      }

      // @doppel:req R7 -- technician list of reports
      if (route === 'GET /api/reports') return send(res, 200, maintenance.list());

      const fixed = /^\/api\/reports\/(\d+)\/fixed$/.exec(path);
      if (req.method === 'POST' && fixed) {
        // @doppel:req R7,R13,R14 -- mark a report fixed; needs a technician session, whose name is recorded
        const tech = technicianFrom(req, technicianAuth);
        if (!tech.ok) return send(res, 401, { error: tech.reason });
        return maintenance.markFixed(Number(fixed[1]), tech.name)
          ? send(res, 200, { ok: true })
          : send(res, 404, { error: 'unknown or already fixed report' });
      }

      if (req.method === 'POST' && path.startsWith('/api/')) {
        const raw = await readRaw(req);
        // @doppel:req R9,R10,R11 -- terminal routes: HTTPS only, then TerminalAuth, 401 when refused
        if (TERMINAL_ROUTES.has(route)) {
          if (!isSecure(req)) return send(res, 403, { accepted: false, reason: 'HTTPS required' });
          const h = req.headers;
          const verdict = auth.verify({
            terminalId: h['x-terminal-id'], method: req.method, path, timestamp: h['x-timestamp'],
            nonce: h['x-nonce'], body: raw, signature: h['x-signature'],
          });
          if (!verdict.ok) return send(res, 401, { accepted: false, reason: verdict.reason });
        }
        const body = parseJson(raw);
        switch (path) {
          // @doppel:req R2,R3 -- unlock, return and reserve go to the ride parts
          case '/api/unlock': {
            if (!isStr(body.memberId) || !isStr(body.dockId)) return send(res, 400, { accepted: false, reason: 'memberId and dockId required' });
            if (body.bikeId !== undefined && !isStr(body.bikeId)) return send(res, 400, { accepted: false, reason: 'bikeId must be text' });
            const r = rideService.unlock(body);
            return send(res, r.accepted ? 200 : 409, r);
          }
          case '/api/return': {
            if (!isStr(body.rideId) || !isStr(body.dockId)) return send(res, 400, { accepted: false, reason: 'rideId and dockId required' });
            // @doppel:req R15 -- optional battery level on return; outside 0 to 100 is refused with 400
            if (body.battery !== undefined && !isBattery(body.battery)) return send(res, 400, { accepted: false, reason: 'battery must be a number from 0 to 100' });
            const r = await rideService.end({ rideId: body.rideId, dockId: body.dockId, lockOk: body.lockOk !== false, battery: body.battery });
            return send(res, r.accepted ? 200 : 409, r);
          }
          case '/api/reserve': {
            if (!isStr(body.memberId) || !isStr(body.dockId)) return send(res, 400, { accepted: false, reason: 'memberId and dockId required' });
            const r = reservations.reserve(body);
            return send(res, r.ok ? 200 : 409, { accepted: r.ok, ...r });
          }
          // @doppel:req R15,R16 -- signed battery report for a docked bike goes to Dock network
          case '/api/battery': {
            if (!isStr(body.dockId) || !isStr(body.bikeId)) return send(res, 400, { accepted: false, reason: 'dockId and bikeId required' });
            if (!isBattery(body.battery)) return send(res, 400, { accepted: false, reason: 'battery must be a number from 0 to 100' });
            const r = dockNetwork.reportBattery(body.dockId, body.bikeId, body.battery);
            return send(res, r.ok ? 200 : 409, r.ok ? { accepted: true } : { accepted: false, reason: r.reason });
          }
          // @doppel:req R6 -- terminal reset and broken reports go to Maintenance
          case '/api/reset': {
            if (!isStr(body.dockId) || !Number.isInteger(body.slot)) return send(res, 400, { accepted: false, reason: 'dockId and slot required' });
            // @doppel:req R13,R14 -- a reset needs a technician session as well as the terminal signature
            const tech = technicianFrom(req, technicianAuth);
            if (!tech.ok) return send(res, 401, { accepted: false, reason: tech.reason });
            const ok = maintenance.resetSlot(body.dockId, body.slot, tech.name);
            return send(res, ok ? 200 : 409, { accepted: ok, ...(ok ? {} : { reason: 'slot is not out of order' }) });
          }
          case '/api/reports': {
            const id = maintenance.report(body);
            return id ? send(res, 200, { accepted: true, id }) : send(res, 400, { accepted: false, reason: 'invalid report' });
          }
        }
        return send(res, 404, { error: 'not found' });
      }

      if (req.method === 'GET') return serveStatic(path, res);
      return send(res, 404, { error: 'not found' });
    } catch (err) {
      return send(res, 400, { error: err.message });
    }
  };
}

export function createServer(app = buildApp(), options) {
  return http.createServer(createHandler(app, options));
}

/** HTTPS server for dock terminals; key and cert come from the environment. */
export function createTlsServer(app = buildApp(), tls, options) {
  return https.createServer(tls, createHandler(app, options));
}
// @doppel:end block=http-api
