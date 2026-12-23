// The trip on the page: its state, its rules and every change to it. The buttons, the
// assistant and the tests all go through this class, so they always agree.
import { Days, PetRules, grams } from "./shared/pet-rules.js";
import { TripPlanner } from "./shared/trip-planner.js";
import { RuleReader } from "./shared/rule-reader.js";
import { STOPS } from "./shared/stops.js";
import { LISTED, NOT_LISTED } from "./shared/countries.js";
import { PARTNERS } from "./partners.js";

export class TripPage {
  static LAST_DAY = 400;
  static LIMITS = { dogKg: [1, 90], carrierKg: [0.3, 40] };

  /**
   * :param onChange: Called after every change, to redraw.
   * :param today: Returns today's date. Tests pass a fixed one.
   */
  constructor(onChange = () => {}, today = Days.today) {
    this.onChange = onChange;
    this.today = today;
    this.stops = Object.values(STOPS).map((stop) => ({ ...stop, from: "saved" }));
    this.name = "Mochi";
    // An ordinary first trip: vaccinated four days ago, leaving in ten days.
    this.trip = {
      dogKg: 6.2, carrierKg: 1.4, snubNosed: false, chipFirst: true, homeCountry: "SG",
      rabiesDate: Days.add(today(), -4), bloodTestDate: null, arrivalDate: Days.add(today(), 10),
    };
  }

  stop(id) {
    return this.stops.find((stop) => stop.id === id);
  }

  needsBloodTest() {
    return !(this.trip.homeCountry in LISTED);
  }

  result() {
    return PetRules.checkTrip(this.stops, this.trip);
  }

  plan() {
    return TripPlanner.plan(this.stops, this.trip, this.today(), this.name);
  }

  /** Change some trip details. Checks everything first: a refusal changes nothing. */
  setTrip(changes) {
    const refuse = (field, reason) => ({ ok: false, field, reason });
    const next = { ...this.trip };
    for (const [field, value] of Object.entries(changes)) {
      if (value === undefined || field === "name") continue;
      if (field in TripPage.LIMITS) {
        const [low, high] = TripPage.LIMITS[field];
        if (!Number.isFinite(value) || value < low || value > high) return refuse(field, `Give a weight from ${low} to ${high} kg.`);
        next[field] = grams(value) / 1000;
      } else if (field === "homeCountry") {
        if (!(value in LISTED) && !(value in NOT_LISTED)) return refuse(field, "Choose a country from the list.");
        next[field] = value;
      } else if (field === "snubNosed" || field === "chipFirst") {
        next[field] = Boolean(value);
      } else if (field.endsWith("Date")) {
        if (field === "bloodTestDate" && !value) { next[field] = null; continue; }
        if (!Days.valid(value)) return refuse(field, "Give a real date, such as 2027-03-14.");
        next[field] = value;
      } else return refuse(field, `Longdog has no "${field}" for a trip.`);
    }
    const name = changes.name === undefined ? this.name : String(changes.name).trim();
    if (!name || name.length > 24) return refuse("name", "Give a name of 1 to 24 letters.");
    if (next.arrivalDate < this.today()) return refuse("arrivalDate", "The arrival day has already passed.");
    if (Days.between(this.today(), next.arrivalDate) > TripPage.LAST_DAY) return refuse("arrivalDate", `Choose an arrival within ${TripPage.LAST_DAY} days.`);
    if (next.rabiesDate > next.arrivalDate) return refuse("rabiesDate", "The rabies vaccine has to come before the arrival day.");
    this.trip = next;
    this.name = name;
    this.onChange();
    return { ok: true, ...this.getTrip() };
  }

  /** Apply the smallest change that makes the trip work, or as much of it as can. */
  applyPlan() {
    const { change } = this.plan();
    return this.setTrip(change);
  }

  /** Use the rules a partner site just gave for itself. */
  useAnswer(stop) {
    this.stops = this.stops.map((old) => (old.id === stop.id ? { ...old, ...stop, from: "live" } : old));
    this.onChange();
  }

  markUnreachable(id) {
    this.stops = this.stops.map((old) => (old.id === id ? { ...old, from: "unreachable" } : old));
    this.onChange();
  }

  /**
   * Take a sentence from a pet policy as a stop's rule. The limit must be written in the
   * sentence, so neither a person's typo nor an AI's guess gets in unnoticed.
   *
   * :param name: Another airline or hotel to put in this place, or undefined to keep it.
   * :param from: "agent" for a sentence the assistant brought back, else "yours".
   */
  useSentence(id, sentence, name, from = "yours") {
    const stop = this.stop(id);
    if (!stop) return { ok: false, field: "stop", reason: "There is no such stop." };
    const newName = String(name ?? "").trim();
    if (newName.length > 40) return { ok: false, field: "name", reason: "Give a name of up to 40 letters." };
    if (stop.kind === "border") {
      const known = stop.rules.find((rule) => rule.says === String(sentence).trim() || (rule.atLeast && new RegExp(`\\b${rule.atLeast} days\\b`).test(sentence)));
      if (!known || newName) return { ok: false, field: "sentence", reason: "Longdog checks the EU's own entry rules at the border, and this sentence is not one of them." };
      this.stops = this.stops.map((old) => (old.id === id ? { ...old, from } : old));
      this.onChange();
      return { ok: true, note: `Matches the EU rule: ${known.says}`, ...this.getTrip() };
    }
    const read = RuleReader.read(sentence, stop.kind);
    if (!read.ok) return { ok: false, field: "sentence", reason: read.reason };
    const replaced = Boolean(newName) && newName !== stop.name;
    const same = (rule) => rule.fact === read.rule.fact;
    // A new place starts with this one rule. The same place keeps its other rules.
    const rules = replaced ? [read.rule] : [read.rule, ...stop.rules.filter((rule) => !same(rule))];
    this.stops = this.stops.map((old) => (old.id === id ? { ...old, name: newName || old.name, rules, from: replaced ? "yours" : from, replaced: replaced || old.replaced } : old));
    this.onChange();
    return { ok: true, note: read.note, ...this.getTrip() };
  }

  /** Put the original stop back. */
  resetStop(id) {
    this.stops = this.stops.map((old) => (old.id === id ? { ...STOPS[id], from: "saved" } : old));
    this.onChange();
  }

  /** What to do and when, once the dates work. */
  todo() {
    const { arrivalDate } = this.trip;
    const first = Days.latest(this.today(), Days.add(arrivalDate, -10));
    const steps = [];
    if (this.needsBloodTest() && this.trip.bloodTestDate) steps.push({ date: this.trip.bloodTestDate, title: "Rabies blood test", text: "An approved laboratory must find at least 0.5 IU/ml. Keep the report." });
    steps.push(
      { date: first, title: "EU health certificate", text: `An official vet signs it. It lasts 10 days, so get it between ${Days.words(first)} and ${Days.words(arrivalDate)}.` },
      { date: arrivalDate, title: "Show the papers in Frankfurt", text: "Go to the travellers’ point of entry with the certificate and your signed declaration that this is not a sale." },
    );
    return steps;
  }

  /** Everything the assistant may know, as plain data. */
  getTrip() {
    const { ok, answers } = this.result();
    const plan = this.plan();
    return {
      today: this.today(),
      dog: { name: this.name, ...this.trip },
      homeCountryName: LISTED[this.trip.homeCountry] || NOT_LISTED[this.trip.homeCountry],
      bloodTestNeeded: this.needsBloodTest(),
      wholeTripWorks: ok,
      stops: answers.map((answer) => {
        const stop = this.stop(answer.id);
        return {
          stop: answer.id, name: answer.name, part: stop.part, saysYes: answer.ok, reason: answer.why || "No problem", rules: stop.rules.map((rule) => rule.says),
          answerFrom: { saved: "saved copy", live: "asked live on this page", agent: "quoted by its assistant", yours: "the visitor's own sentence", unreachable: "saved copy, the site did not answer" }[stop.from],
          link: stop.replaced ? null : `${PARTNERS[stop.id].origin}/`,
        };
      }),
      whatWouldWork: plan.fixes.map((fix) => fix.text),
      smallestChange: plan.change,
      cannotBeFixed: plan.blocked.map((item) => item.text),
      papers: ok ? this.todo() : [],
      disclaimer: "Kitebird Air, Noordvogel and Hotel Lindenpoort are fictional. The border rules are the EU's. Not legal or veterinary advice.",
    };
  }
}
