// Builds every site into dist/<config>/<site>/. Usage: node tools/build.mjs [local|live] [--check]
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { STOPS } from "../shared/stops.js";
import { LISTED, NOT_LISTED } from "../shared/countries.js";
import { PARTNER_SITES } from "../src/partner/sites.mjs";

const root = new URL("..", import.meta.url).pathname;
const which = process.argv[2] || "local";
const sites = JSON.parse(readFileSync(`${root}config/sites.json`, "utf8"))[which];
if (!sites) throw new Error(`No "${which}" in config/sites.json.`);
const LOCAL_HELPER = "http://127.0.0.1:8795";
const read = (path) => readFileSync(root + path, "utf8");
const kit = (path) => read(`tools/kit/templates/${path}`);

/** Fill {{NAME}} placeholders, and fail on one with no value. */
function fill(text, values) {
  return text.replace(/\{\{(\w+)\}\}/g, (whole, key) => {
    if (!(key in values)) throw new Error(`No value for ${whole}.`);
    return values[key];
  });
}

// The starter kit's own rule texts, so our networks keep its wording.
const template = kit("network.hocon");
const block = (name) => {
  const text = template.split(`"${name}": """`)[1].split('"""')[0];
  return text.split("\n").filter((line) => !line.startsWith("TODO") && !line.startsWith("When the visitor asks for something this site cannot do")).join("\n").trimEnd();
};
const texts = { GROUNDING: block("grounding_rules"), CRUSE: `${block("cruse_rules")}\n`, PARTNER_RULES: `${block("partner_rules").replace("website_<read_action>", "website_get_trip")}\n` };

function buildSite({ id, network, front, brand, description, queries, tools, peers, primary, greeting, heading, promise, values, source, css, soft, chips = queries }) {
  const out = `${root}dist/${which}/${id}/`;
  rmSync(out, { recursive: true, force: true });
  mkdirSync(`${out}bridge`, { recursive: true });
  cpSync(`${root}shared/runtime`, `${out}runtime`, { recursive: true });
  cpSync(`${root}LICENSE`, `${out}LICENSE`);
  const write = (path, text) => writeFileSync(out + path, text);
  const all = { ...sites, ...texts, ...values, ORIGIN: sites[id], ASSISTANT: fill(read("src/assistant-section.html"), { HEADING: heading, PROMISE: promise, CHIPS: chips.map((chip) => `<button type="button">${chip}</button>`).join("") }) };
  write("index.html", fill(read(`src/${source}/index.html`), all));
  write("style.css", `${css}\n${kit("assistant.css").replace(".assistant { margin-top: 48px; }", "").replace("height: 720px", "height: 560px").replace(/#agent-app \{[^}]*\}/, `#agent-app {\n  --ns-font: inherit;\n  --ns-bg: #ffffff;\n  --ns-fg: #1f2433;\n  --ns-primary: ${primary};\n  --ns-accent: ${primary};\n  --ns-border: #c9cfdd;\n  --ns-panelbg: #ffffff;\n  --ns-msgbg: #f1f3f8;\n  --ns-muted: #55607a;\n}`)}\n:root { --chat-ink: ${primary}; --chat-soft: ${soft}; }${read("src/assistant.css")}`);
  cpSync(`${root}src/assistant-chips.js`, `${out}assistant-chips.js`);
  write(`${network}.hocon`, fill(read(`src/${source}/network.hocon`), all));
  // site.js is the kit's, with this site's greeting and no irreversible action to describe.
  write("site.js", kit("site.js")
    .replace(/^\/\/ TODO: import the class[\s\S]*?import \{ App \} from "\.\/script\.js";\n/m, "")
    .replace(/GREETING = "[^"]*"/, `GREETING = ${JSON.stringify(greeting)}`)
    .replace(/static DIALOGS = \{[\s\S]*?\n  \};/, "static DIALOGS = {};")
    .replace(/    \/\/ TODO: return details[\s\S]*?    return \{\};/, "    return {};"));
  const manifest = JSON.parse(kit("agent-manifest.json").replaceAll("<network_name>", network).replaceAll("<front_agent_name>", front).replaceAll("<protocol_name>", "nsdeploy"));
  manifest.brand = brand;
  Object.assign(manifest.networks[0], { description, sample_queries: queries });
  manifest.allowed_peers = peers;
  if (peers.length) manifest.peer_policy.note = "Calls only the partner sites in allowed_peers, after the visitor agrees.";
  // With no visitor key, the site's own scripted helper answers (shared/helper). A key goes only to the visitor's provider.
  manifest.llm_router = { ...manifest.llm_router, base_url: `${which === "local" ? LOCAL_HELPER : sites[id]}/api/v1`, publisher_funded: true, mock: false };
  manifest.theme.primary = primary;
  manifest.actions.agentTools = tools;
  write("agent-manifest.json", `${JSON.stringify(manifest, null, 2)}\n`);
  write("links.json", kit("links.json").replace("<network_name>", network));
  return { out, write, finish() {
    const args = [`${root}tools/kit/scripts/build_network.mjs`, `${out}${network}.hocon`, "--manifest", `${out}agent-manifest.json`];
    for (const extra of [[], ["--check"]]) {
      const run = spawnSync(process.execPath, [...args, ...extra], { encoding: "utf8" });
      const said = run.stdout + run.stderr;
      if (run.status !== 0 || /^\s*(warning|- warn)/im.test(said)) console.log(`== ${id}\n${said}`);
      else if (extra.length) console.log(`built ${id}`);
      if (run.status !== 0) process.exit(1);
    }
  } };
}

// Longdog itself.
{
  const queries = [...read("src/longdog/network.hocon").split('"sample_queries": [')[1].split("]")[0].matchAll(/"([^"]+)"/g)].map((match) => match[1]);
  const site = buildSite({
    id: "longdog", network: "longdog", front: "longdog_guide", brand: "Longdog", source: "longdog", css: read("src/longdog/style.css"), primary: "#17306b", soft: "#fff3cf", queries,
    chips: ["Ask all four stops", "Apply that change", "We live in Jakarta, not Singapore", "My airline says: Pets up to 8 kg including the carrier may travel in the cabin."],
    description: "Check whether one dog can make a whole trip, ask each stop for its rule, and find the smallest change that works.",
    tools: ["get_trip", "set_trip", "record_answer", "check_sentences"], peers: Object.keys(PARTNER_SITES).map((id) => sites[id]),
    heading: "Ask in your own words", promise: "Tell the assistant about your dog, or paste a sentence from an airline’s pet page. It can ask each stop’s own assistant, and it fills in the trip above.",
    greeting: "Tell me about your dog and the trip, or ask me to check all four stops. I ask you before I contact each one.", values: {},
  });
  for (const file of ["app.js", "ask-stops.js", "trip-page.js", "check-sentences.js", "proof.js", "site-actions.js", "bridge/bridge-actions.js", "favicon.svg"]) cpSync(`${root}src/longdog/${file}`, site.out + file);
  if (existsSync(`${root}src/longdog/og.png`)) cpSync(`${root}src/longdog/og.png`, `${site.out}og.png`);
  mkdirSync(`${site.out}shared`);
  for (const file of ["pet-rules.js", "trip-planner.js", "rule-reader.js", "countries.js", "stops.js"]) cpSync(`${root}shared/${file}`, `${site.out}shared/${file}`);
  site.write("partners.js", `// Written by tools/build.mjs from config/sites.json.\nexport const PARTNERS = ${JSON.stringify(Object.fromEntries(Object.keys(PARTNER_SITES).map((id) => [id, { name: STOPS[id].name, origin: sites[id] }])), null, 2)};\n`);
  site.finish();
}

const options = (countries) => Object.entries(countries).sort((a, b) => a[1].localeCompare(b[1])).map(([code, name]) => `<option value="${code}"${code === "SG" ? " selected" : ""}>${name}</option>`).join("");
for (const [id, partner] of Object.entries(PARTNER_SITES)) {
  const stop = STOPS[id];
  const { look } = partner;
  const site = buildSite({
    id, network: partner.network, front: `${partner.network}_agent`, brand: stop.name, source: "partner", primary: look.dark, soft: look.panel, queries: partner.queries, tools: ["get_pet_rules", "check_dog"], peers: [],
    css: fill(read("src/partner/style.css"), { ...look, display: look.display || look.family }), description: `Ask about ${stop.name}'s rules for dogs, and check your own dog.`,
    heading: `Ask ${stop.name}`, promise: "Ask about the dog rules, or give your dog’s details and get a check.", greeting: "Ask me about our dog rules, or tell me about your dog and I will check.",
    values: {
      NAME: stop.name, NETWORK: partner.network, TITLE: partner.title, LEAD: partner.lead, FONT: look.font.replaceAll("&", "&amp;"), ART: partner.art, CONTACT: partner.contact, NOTE: partner.note, ROLE: partner.role, CANNOT: partner.cannot,
      DESCRIPTION: `Ask about ${stop.name}'s rules for dogs, and check your own dog.`, QUERIES: JSON.stringify(partner.queries),
      FORM: partner.form.replace("{{COUNTRIES}}", `<optgroup label="No blood test needed">${options(LISTED)}</optgroup><optgroup label="Blood test needed">${options(NOT_LISTED)}</optgroup>`),
      SOURCE: stop.source ? `<p>Source: <a href="${stop.source}">European Commission, bringing a pet into the EU</a>. Countries: <a href="https://eur-lex.europa.eu/eli/reg_impl/2026/636/oj">Regulation (EU) 2026/636</a>, Annexes I and II.</p>` : "",
    },
  });
  for (const file of ["app.js", "desk.js", "site-actions.js", "bridge/bridge-actions.js"]) cpSync(`${root}src/partner/${file}`, site.out + file);
  mkdirSync(`${site.out}shared`);
  for (const file of ["pet-rules.js", "countries.js"]) cpSync(`${root}shared/${file}`, `${site.out}shared/${file}`);
  site.write("stop.js", `// Written by tools/build.mjs from shared/stops.js.\nexport const STOP = ${JSON.stringify(stop, null, 2)};\n`);
  site.write("site-info.js", `export const SITE = ${JSON.stringify({ contact: partner.contact, page: `${sites[id]}/`, note: partner.note }, null, 2)};\n`);
  site.write("favicon.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${look.main}"/><text x="32" y="45" text-anchor="middle" font-family="sans-serif" font-weight="800" font-size="36" fill="#fff">${stop.name.replace("Hotel ", "")[0]}</text></svg>\n`);
  site.finish();
}
