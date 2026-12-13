// Runs a real MongoDB on 127.0.0.1:27017 for local development and tests, without installing MongoDB.
// Data is kept in .local-db/ between runs. Stop with Ctrl+C.
import { mkdirSync } from "node:fs";
import { MongoMemoryServer } from "mongodb-memory-server";

const dbPath = new URL("../.local-db/", import.meta.url);
mkdirSync(dbPath, { recursive: true });
const port = Number(process.env.LOCAL_DB_PORT) || 27017;
// Pinned to 7.0 (as in CI): the data already in .local-db cannot be opened by the package's newer default.
const server = await MongoMemoryServer.create({ binary: { version: "7.0.24" }, instance: { port, ip: "127.0.0.1", dbPath: decodeURIComponent(dbPath.pathname.replace(/^\/([A-Za-z]:)/, "$1")), storageEngine: "wiredTiger" } });
console.log(`Local MongoDB ready at ${server.getUri()}`);
const stop = async () => { await server.stop({ doCleanup: false }); process.exit(0); };
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
