// Serves the built-in helper as an OpenAI-style chat endpoint, so the runtime can use it as
// the site's default model. It takes no key, keeps nothing and calls no other service.
import { Helper } from "./helper.js";

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type" };
const MOST_BYTES = 400_000;
const refuse = (status, text) => new Response(text, { status, headers: { ...CORS, "Content-Type": "text/plain; charset=utf-8" } });

export class HelperEndpoint {
  static options() {
    return new Response(null, { status: 204, headers: CORS });
  }

  static models() {
    return Response.json({ object: "list", data: [{ id: Helper.MODEL, object: "model", owned_by: "longdog" }] }, { headers: CORS });
  }

  static async chat(request) {
    // A visitor's key belongs only at their own provider, so never accept one here.
    if (request.headers.get("authorization")) return refuse(400, "This built-in helper takes no key. Remove the key, or choose your AI provider in the settings.");
    let body;
    try {
      const text = await request.text();
      if (text.length > MOST_BYTES) return refuse(413, "This chat is too long for the built-in helper. Start a new chat.");
      body = JSON.parse(text);
    } catch {
      return refuse(400, "The built-in helper could not read this message.");
    }
    if (!Array.isArray(body?.messages)) return refuse(400, "The built-in helper needs a message.");
    const id = `helper-${crypto.randomUUID()}`;
    let reply;
    try {
      reply = Helper.reply({ messages: body.messages, tools: Array.isArray(body.tools) ? body.tools : [] });
    } catch {
      return refuse(500, "The built-in helper could not answer that. Try other words, or use the page directly.");
    }
    const calls = reply.calls?.map((call, index) => ({ index, id: `${id}-${index}`, type: "function", function: { name: call.name, arguments: JSON.stringify(call.args) } }));
    const message = calls ? { role: "assistant", content: null, tool_calls: calls } : { role: "assistant", content: reply.text };
    const finish = calls ? "tool_calls" : "stop";
    const base = { id, created: Math.floor(Date.now() / 1000), model: Helper.MODEL };
    if (!body.stream) return Response.json({ ...base, object: "chat.completion", choices: [{ index: 0, message, finish_reason: finish }] }, { headers: CORS });
    const chunk = (delta, reason) => `data: ${JSON.stringify({ ...base, object: "chat.completion.chunk", choices: [{ index: 0, delta, finish_reason: reason }] })}\n\n`;
    return new Response(`${chunk(message, null)}${chunk({}, finish)}data: [DONE]\n\n`, { headers: { ...CORS, "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-store" } });
  }
}
