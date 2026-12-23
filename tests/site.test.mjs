// Checks the built sites in dist/local: the page's rules, what partners share, and that the
// published networks run in the real runtime with a scripted model. No provider is called.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
const site = (id, file) => new URL(`../dist/local/${id}/${file}`, import.meta.url);
const { TripPage } = await import(site("longdog", "trip-page.js"));
const { CheckSentences } = await import(site("longdog", "check-sentences.js"));
const { AskStops } = await import(site("longdog", "ask-stops.js"));
const { Proof } = await import(site("longdog", "proof.js"));
const { Days } = await import(site("longdog", "shared/pet-rules.js"));
const { ActionRegistry } = await import(site("longdog", "runtime/actions.js"));
const { AgentNetwork } = await import(site("longdog", "runtime/kernel.js"));
const { runAgent } = await import(site("longdog", "runtime/runner.js"));
const { TraceBus } = await import(site("longdog", "runtime/trace.js"));
const { ScriptedModel } = await import("../tools/kit/templates/tests/scripted_model.mjs");
const TODAY = "2027-01-11";
const page = () => new TripPage(() => {}, () => TODAY);
const PARTNERS = { kitebird: "kitebird_air", border: "border_desk", noordvogel: "noordvogel", lindenpoort: "hotel_lindenpoort" };

test("the opening trip has two refusals and one fix that works", () => {
  const p = page();
  assert.equal(p.result().refusals, 2);
  assert.equal(p.applyPlan().wholeTripWorks, true);
  assert.deepEqual([p.trip.carrierKg, p.trip.arrivalDate], [0.8, "2027-01-28"]);
  assert.deepEqual(p.todo().map((step) => step.date), ["2027-01-18", "2027-01-28"]);
});
test("a refused change leaves the trip as it was", () => {
  for (const bad of [{ dogKg: 0 }, { dogKg: Number.NaN }, { carrierKg: 99 }, { homeCountry: "ZZ" }, { arrivalDate: "2027-02-30" }, { arrivalDate: "2027-01-10" }, { arrivalDate: "2029-01-01" }, { rabiesDate: "2027-02-01" }, { name: " " }, { colour: 1 }, { dogKg: 5, carrierKg: 99 }]) {
    const p = page();
    const before = JSON.stringify([p.trip, p.name]);
    assert.equal(p.setTrip(bad).ok, false, JSON.stringify(bad));
    assert.equal(JSON.stringify([p.trip, p.name]), before);
  }
});
test("the visitor's own airline replaces the stop, and can be undone", () => {
  const p = page();
  assert.equal(p.useSentence("noordvogel", "Small dogs are welcome.", "My Air").ok, false);
  const done = p.useSentence("noordvogel", "Pets up to 8 kg (17 lb) including the carrier may travel in the cabin.", "My Air");
  assert.equal(done.stops[2].saysYes, true);
  assert.equal(done.stops[2].link, null);
  p.resetStop("noordvogel");
  assert.equal(p.stop("noordvogel").name, "Noordvogel");
  assert.equal(p.result().answers[2].ok, false);
});
test("an assistant's quote counts only when the limit is in the words", () => {
  const p = page();
  assert.equal(p.useSentence("noordvogel", "Dogs are fine on every flight.", undefined, "agent").ok, false);
  assert.equal(p.useSentence("border", "Dogs may enter after 5 days.", undefined, "agent").ok, false);
  assert.equal(p.useSentence("border", "At least 21 days must pass after the first rabies vaccination.", undefined, "agent").ok, true);
  assert.equal(p.useSentence("noordvogel", "Cabin dogs may weigh up to 7 kg together with their carrier.", undefined, "agent").ok, true);
  assert.equal(p.stop("noordvogel").rules.length, 2, "the snub-nosed rule must stay");
});
test("the shared check works for any places", () => {
  const out = CheckSentences.run({ dogKg: 6, carrierKg: 1.5, places: [{ name: "A", kind: "airline", sentence: "Up to 7 kg with carrier." }, { name: "B", kind: "hotel", sentence: "Dogs up to 20 kg." }, { name: "C", kind: "airline", sentence: "Ask us." }] });
  assert.deepEqual(out.answers.map((a) => a.answer), ["no", "yes", "unclear"]);
  assert.equal(out.everyPlaceSaysYes, false);
});
test("a partner's answer is refused unless it is known rules", () => {
  const good = { id: "x", kind: "hotel", name: "X", part: "p", rules: [{ id: "a", fact: "dogKg", atMost: 5, says: "Up to 5 kg." }], extra: "<b>" };
  assert.equal("extra" in AskStops.checked(good, "x"), false);
  for (const rules of [[], [{ id: "a", fact: "dogKg", atMost: "5", says: "s" }], [{ id: "a", fact: "nope", atMost: 5, says: "s" }], [{ id: "a", fact: "dogKg", atMost: 5, atLeast: 2, says: "s" }], [{ id: "a", fact: "dogKg", atMost: 5 }], [{ id: "a", fact: "dogKg", atMost: 5, says: "s", unless: { fact: "dogKg", in: [1] } }]]) {
    assert.throws(() => AskStops.checked({ ...good, rules }, "x"), JSON.stringify(rules));
  }
  assert.throws(() => AskStops.checked(good, "y"));
});
test("the page's proof finds nothing wrong", async () => {
  const count = await Proof.run(page().stops, TODAY, () => {});
  assert.equal(count.wrong, 0);
  assert.equal(count.fine + count.fixed + count.blocked, count.total);
  assert.ok(count.fixed > 3000, JSON.stringify(count));
});

for (const [id, network] of Object.entries(PARTNERS)) {
  test(`${id}: another site's visitor gets live rules from its agent`, async () => {
    const { registerActions } = await import(site(id, "bridge/bridge-actions.js"));
    const config = JSON.parse(await readFile(site(id, `${network}.network.json`), "utf8"));
    const manifest = JSON.parse(await readFile(site(id, "agent-manifest.json"), "utf8"));
    const shared = [];
    await registerActions({ register: (definition) => shared.push(definition) });
    assert.deepEqual(shared.map((d) => [d.name, d.effect, d.availability, d.callerOrigins]), ["get_pet_rules", "check_dog"].map((name) => [name, "read", "bridge", ["*"]]));
    const rules = AskStops.checked(shared[0].execute({}).stop, id);
    assert.deepEqual(rules.rules.map((r) => r.says), page().stop(id).rules.map((r) => r.says), "the saved answer must match the site");
    // The site's own page, driven through the runtime by a scripted model.
    const base = "http://localhost:9";
    const registry = new ActionRegistry();
    for (const { availability, callerOrigins, ...own } of shared) registry.register({ base, network }, own);
    const net = new AgentNetwork(config, network);
    const model = new ScriptedModel([{ tool: "website_get_pet_rules" }, { tool: "website_check_dog", arguments: {} }, { text: "Here is the rule." }]);
    const ctx = { network: net, manifest, actions: registry, baseOrigin: base, displayOrigin: "localhost:9", trace: new TraceBus(), isTop: true, frontMan: net.findFrontMan(), history: [], llm: model };
    await runAgent(ctx, ctx.frontMan, "What is your main rule for dogs?", null, []);
    const [read, check] = model.toolResults(2);
    assert.equal(read.result.stop.id, id);
    assert.equal(check.result.ok, false);
    assert.ok(check.result.missing.length, "missing details are asked for, not guessed");
  });
}
test("a partner's own check agrees with Longdog's", async () => {
  const desk = async (id) => (await import(site(id, "desk.js"))).PET_DESK;
  const trip = page().trip;
  for (const [id, args] of Object.entries({ kitebird: { dogKg: 6.2, carrierKg: 1.4 }, noordvogel: { dogKg: 6.2, carrierKg: 1.4, snubNosed: false }, lindenpoort: { dogKg: 6.2 }, border: { homeCountry: "SG", chipFirst: true, rabiesDate: trip.rabiesDate, arrivalDate: trip.arrivalDate } })) {
    assert.equal((await desk(id)).checkDog(args).ok, page().result().answers.find((a) => a.id === id).ok, id);
  }
  assert.equal((await desk("border")).checkDog({ homeCountry: "ID", chipFirst: true, rabiesDate: "2027-01-07", arrivalDate: "2027-05-07", bloodTestDate: "2027-02-06" }).ok, true);
  assert.equal(Days.between("2027-02-06", "2027-05-07"), 90);
});
test("one model call stays inside the kit's size budget", async () => {
  const text = await readFile(site("longdog", "longdog.network.json"), "utf8");
  const front = new AgentNetwork(JSON.parse(text), "longdog").getAgentSpec("longdog_guide");
  assert.ok(front.instructions.length < 5000, String(front.instructions.length));
  assert.ok(!/TODO|\{\{/.test(text));
});
