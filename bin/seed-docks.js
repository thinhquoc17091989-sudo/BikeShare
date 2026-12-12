// @doppel:begin block=dock-network req=R1,R2,R8 design=bike-share/riding
// Starts the server with every dock seeded with bikes and one test member (M1, card TEST-CARD).
// State is in memory, so seeding has to happen inside the running server process.
import { buildApp, createServer } from '../src/http-api.js';
import { seedDocks } from '../src/dock-network.js';

const bikesPerDock = Number(process.argv[2] ?? 10);
const app = buildApp();
const bikes = seedDocks(app.dockNetwork, bikesPerDock);
app.billing.registerMember('M1', 'TEST-CARD');
const port = Number(process.env.PORT ?? 3000);
createServer(app).listen(port, () => console.log(`seeded ${bikes} bikes; listening on http://localhost:${port}`));
// @doppel:end block=dock-network
