// Starts the web app and the live-updates service together, so dashboards say "Live updates on" without a second terminal.
// Run: npm run dev:all   (the plain `npm run dev` still starts only the web app.)
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";

if (!existsSync("realtime-server/node_modules")) {
  console.error('The live-updates service is not installed. Run once: cd realtime-server && npm install');
  process.exit(1);
}
const run = (name, args) => {
  const child = spawn(process.execPath, args, { stdio: "inherit", env: process.env });
  child.on("exit", (code) => { console.log(`[${name}] stopped (${code ?? "signal"})`); stop(); });
  return child;
};
const children = [
  run("realtime", ["--env-file-if-exists=.env.local", "realtime-server/server.mjs"]),
  run("web", ["node_modules/next/dist/bin/next", "dev"]),
];
let stopping = false;
function stop() {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill();
  setTimeout(() => process.exit(0), 500);
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
