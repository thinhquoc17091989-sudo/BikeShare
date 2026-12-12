// @doppel:begin block=http-api req=R2,R3,R6,R7,R8,R9,R10,R11,R15 design=bike-share
import { readFileSync } from 'node:fs';
import { buildApp, createServer, createTlsServer } from '../src/http-api.js';

const app = buildApp();
const port = Number(process.env.PORT ?? 3000);
createServer(app).listen(port, () => console.log(`bike share (pages, no terminal routes) on http://localhost:${port}`));

// @doppel:req R11 -- terminal traffic over HTTPS only; key and certificate come from the environment
const { TLS_KEY_FILE, TLS_CERT_FILE } = process.env;
if (TLS_KEY_FILE && TLS_CERT_FILE) {
  const tlsPort = Number(process.env.TLS_PORT ?? 3443);
  const tls = { key: readFileSync(TLS_KEY_FILE), cert: readFileSync(TLS_CERT_FILE) };
  createTlsServer(app, tls).listen(tlsPort, () => console.log(`terminals on https://localhost:${tlsPort}`));
} else {
  console.warn('TLS_KEY_FILE and TLS_CERT_FILE not set: terminal routes are unavailable');
}
// @doppel:end block=http-api
