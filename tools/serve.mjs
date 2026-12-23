// Serves all five sites for local use, each on its own origin. Usage: node tools/serve.mjs
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
const root = new URL("..", import.meta.url).pathname;
for (const [id, origin] of Object.entries(JSON.parse(readFileSync(`${root}config/sites.json`, "utf8")).local)) {
  const { hostname, port } = new URL(origin);
  spawn(process.execPath, [`${root}tools/kit/scripts/serve_site.mjs`, `${root}dist/local/${id}`, "--port", port, "--open-as", hostname], { stdio: "inherit" });
}
