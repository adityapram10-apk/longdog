import assert from "node:assert/strict";
import test from "node:test";
import { Days, PetRules } from "../shared/pet-rules.js";
import { TripPlanner } from "../shared/trip-planner.js";
import { RuleReader } from "../shared/rule-reader.js";
import { STOPS } from "../shared/stops.js";
import { LISTED, NOT_LISTED } from "../shared/countries.js";

const TODAY = "2027-01-11";
const stops = Object.values(STOPS);
const trip = (over = {}) => ({ dogKg: 6.2, carrierKg: 1.4, snubNosed: false, chipFirst: true, homeCountry: "SG", rabiesDate: "2027-01-07", bloodTestDate: null, arrivalDate: "2027-01-21", ...over });
const why = (over) => PetRules.checkTrip(stops, trip(over)).answers.map((a) => a.why);

test("the opening trip: two stops refuse, with the exact shortfall", () => {
  assert.deepEqual(why(), ["", "7 days too early", "0.6 kg too heavy", ""]);
});
test("limits are inclusive, to the gram and the day", () => {
  assert.equal(PetRules.checkTrip(stops, trip({ carrierKg: 0.8, arrivalDate: "2027-01-28" })).ok, true);
  assert.deepEqual(why({ carrierKg: 0.81, arrivalDate: "2027-01-27" }), ["", "1 day too early", "0.01 kg too heavy", ""]);
});
test("unlisted country: 30 days to the test, then 90 days, worked out by hand", () => {
  const t = trip({ homeCountry: "ID" });
  const plan = TripPlanner.plan(stops, t, TODAY);
  // 7 Jan + 30 = 6 Feb; 6 Feb + 90 = 7 May (22 days left in Feb, 31 Mar, 30 Apr, 7 May).
  assert.equal(plan.change.bloodTestDate, "2027-02-06");
  assert.equal(plan.change.arrivalDate, "2027-05-07");
  assert.equal(PetRules.checkTrip(stops, { ...t, ...plan.change }).ok, true);
});
test("chip after vaccine means a new vaccine and a new wait", () => {
  const plan = TripPlanner.plan(stops, trip({ chipFirst: false }), TODAY);
  assert.deepEqual([plan.change.rabiesDate, plan.change.arrivalDate], [TODAY, "2027-02-01"]);
});
test("a dog too heavy for any carrier, or snub-nosed, is told to change the airline", () => {
  assert.deepEqual(TripPlanner.plan(stops, trip({ dogKg: 6.5 }), TODAY).blocked.map((b) => b.stop), ["Noordvogel"]);
  assert.deepEqual(TripPlanner.plan(stops, trip({ dogKg: 11 }), TODAY).blocked.map((b) => b.stop), ["Hotel Lindenpoort", "Kitebird Air", "Noordvogel"]);
  assert.deepEqual(TripPlanner.plan(stops, trip({ snubNosed: true }), TODAY).blocked.map((b) => b.stop), ["Noordvogel"]);
});
test("every suggested fix works, and nothing smaller does", () => {
  let checked = 0;
  for (let dog = 30; dog <= 110; dog += 4) for (let bag = 6; bag <= 30; bag += 3) for (const homeCountry of ["SG", "ID"])
    for (const chipFirst of [true, false]) for (const wait of [1, 14, 20, 21, 60]) for (const bloodTestDate of [null, "2027-01-20", "2027-02-20"]) {
      const t = trip({ dogKg: dog / 10, carrierKg: bag / 10, homeCountry, chipFirst, bloodTestDate, arrivalDate: Days.add("2027-01-07", wait) });
      const plan = TripPlanner.plan(stops, t, TODAY);
      const fixed = { ...t, ...plan.change };
      const after = PetRules.checkTrip(stops, fixed);
      assert.equal(after.ok, plan.works, JSON.stringify(t));
      if (!plan.works) assert.deepEqual(after.answers.filter((a) => !a.ok).map((a) => a.name).sort(), plan.blocked.map((b) => b.stop).sort());
      if (plan.works && plan.change.carrierKg !== undefined) assert.equal(PetRules.checkTrip(stops, { ...fixed, carrierKg: plan.change.carrierKg + 0.01 }).ok, false);
      if (plan.works && plan.change.arrivalDate) assert.equal(PetRules.checkTrip(stops, { ...fixed, arrivalDate: Days.add(fixed.arrivalDate, -1) }).ok, false);
      checked += 1;
    }
  assert.ok(checked > 10000, String(checked));
});
test("the reader takes a limit only from the words", () => {
  const kg = (s, p) => RuleReader.read(s, p).rule?.atMost;
  assert.equal(kg("Pets up to 8 kg (17 lb) including the carrier."), 8);
  assert.equal(kg("The combined weight must not exceed 17 lbs (8 kg)."), 8);
  assert.equal(kg("Max 20 lb including carrier"), 9);
  assert.equal(kg("Hunde bis 7,5 kg inkl. bag"), 7.5);
  assert.equal(RuleReader.read("Dogs up to 8 kg, excluding the carrier.").rule.fact, "dogKg");
  assert.equal(RuleReader.read("Dogs up to 15 kg are welcome.", "hotel").rule.fact, "dogKg");
  assert.match(RuleReader.read("Dogs up to 8 kg.").note, /to be safe/);
  assert.equal(RuleReader.read("Small dogs are welcome.").ok, false);
  assert.match(RuleReader.read("Cabin 8 kg, hold 32 kg").reason, /2 different weights/);
  assert.equal(RuleReader.read("We do not accept pets on board.").rule.fact, "isADog");
  assert.equal(RuleReader.read("Pets are not allowed.").rule.fact, "isADog");
  assert.equal(RuleReader.read("x".repeat(301)).ok, false);
});
test("published sentences say the same limit as their rule", () => {
  for (const stop of stops) for (const rule of stop.rules) {
    if (rule.fact.endsWith("Kg")) {
      const read = RuleReader.read(rule.says, stop.kind);
      assert.deepEqual([read.rule.fact, read.rule.atMost], [rule.fact, rule.atMost], rule.says);
    } else if (rule.atLeast) assert.ok(rule.says.includes(`${rule.atLeast} days`), rule.says);
  }
});
test("no country is both listed and not listed", () => {
  assert.deepEqual(Object.keys(LISTED).filter((code) => code in NOT_LISTED), []);
  assert.equal(Object.keys(LISTED).length, 57);
});
