// @doppel:begin block=http-api req=R2,R3,R6,R7,R8 design=bike-share
import { createServer } from '../src/http-api.js';

const port = Number(process.env.PORT ?? 3000);
createServer().listen(port, () => console.log(`bike share listening on http://localhost:${port}`));
// @doppel:end block=http-api
