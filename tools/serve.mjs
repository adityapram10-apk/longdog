// Serves all five sites for local use, each on its own origin. Usage: node tools/serve.mjs
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { HelperEndpoint } from "../shared/helper/endpoint.js";
const root = new URL("..", import.meta.url).pathname;
for (const [id, origin] of Object.entries(JSON.parse(readFileSync(`${root}config/sites.json`, "utf8")).local)) {
  const { hostname, port } = new URL(origin);
  spawn(process.execPath, [`${root}tools/kit/scripts/serve_site.mjs`, `${root}dist/local/${id}`, "--port", port, "--open-as", hostname], { stdio: "inherit" });
}
// The built-in helper. Live, each site serves it at /api/v1 (see api/).
createServer(async (request, response) => {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const answer = request.method === "OPTIONS" ? HelperEndpoint.options()
    : request.method === "POST" && request.url === "/api/v1/chat/completions" ? await HelperEndpoint.chat(new Request("http://127.0.0.1:8795/", { method: "POST", headers: request.headers, body: Buffer.concat(chunks) }))
    : request.url === "/api/v1/models" ? HelperEndpoint.models() : new Response("Not found", { status: 404 });
  response.writeHead(answer.status, Object.fromEntries(answer.headers));
  response.end(await answer.text());
}).listen(8795, "127.0.0.1");
