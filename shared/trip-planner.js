// Finds the smallest change that turns every "no" on a trip into a "yes". Plain code, no AI.
import { Days, PetRules, grams, kgText } from "./pet-rules.js";

export class TripPlanner {
  /** Soft cabin carriers lighter than this are hard to find, so no fix asks for one. */
  static LIGHTEST_CARRIER_KG = 0.6;

  /**
   * :return: {works, change, fixes: [{id, text}], blocked: [{stop, text}]}.
   *   "change" holds the trip fields to replace. When "works" is true, the changed trip
   *   passes every rule. "blocked" lists the stops no change to this trip can satisfy.
   */
  static plan(stops, trip, today, name = "your dog") {
    const facts = PetRules.facts(trip);
    const rules = stops.flatMap((stop) => stop.rules.filter((rule) => PetRules.applies(rule, facts)).map((rule) => ({ ...rule, stop: stop.name })));
    const of = (fact) => rules.filter((rule) => rule.fact === fact);
    const fails = (rule) => !PetRules.check(rule, trip).ok;
    const change = {};
    const fixes = [];
    const blocked = [];
    const block = (stop, text) => { if (!blocked.some((item) => item.stop === stop)) blocked.push({ stop, text }); };

    for (const rule of of("isADog").filter(fails)) block(rule.stop, `${rule.stop} takes no dogs. Choose another one for this part of the trip.`);
    for (const rule of of("snubNosed").filter(fails)) block(rule.stop, `${rule.stop} does not take snub-nosed dogs. Choose another one for this part of the trip.`);
    for (const rule of of("dogKg").filter(fails)) block(rule.stop, `${rule.stop} takes dogs up to ${kgText(rule.atMost)}. Choose another one for this part of the trip.`);

    // Weight: change the carrier, never the dog.
    const tooHeavy = of("dogAndCarrierKg").filter(fails);
    const lightest = grams(TripPlanner.LIGHTEST_CARRIER_KG);
    for (const rule of tooHeavy.filter((rule) => grams(trip.dogKg) + lightest > grams(rule.atMost))) {
      block(rule.stop, `${rule.stop} stops at ${kgText(rule.atMost)} with the carrier, and ${name} is too heavy for that in any carrier. Choose another one for this part of the trip.`);
    }
    const reachable = tooHeavy.filter((rule) => !blocked.some((item) => item.stop === rule.stop));
    if (reachable.length) {
      const limit = Math.min(...reachable.map((rule) => grams(rule.atMost)));
      change.carrierKg = (limit - grams(trip.dogKg)) / 1000;
      fixes.push({ id: "carrier", text: `Swap the ${kgText(trip.carrierKg)} carrier for one of ${kgText(change.carrierKg)} or less.` });
    }

    // Dates: each step starts from the one before it.
    let rabies = trip.rabiesDate;
    if (of("chipFirst").some(fails) || (!rabies && of("daysFromRabiesToArrival").length)) {
      if (trip.chipFirst === false) change.chipFirst = true;
      rabies = change.rabiesDate = today;
      fixes.push({ id: "vaccine", text: trip.chipFirst === false
        ? `Have the chip read, then repeat the rabies vaccine. The date below assumes today, ${Days.words(today)}.`
        : `Have ${name} vaccinated against rabies. The date below assumes today, ${Days.words(today)}.` });
    }
    const waits = of("daysFromRabiesToArrival").map((rule) => Days.add(rabies, rule.atLeast));
    const beforeTest = of("daysFromRabiesToBloodTest").map((rule) => Days.add(rabies, rule.atLeast));
    if (beforeTest.length) {
      let test = trip.bloodTestDate;
      const earliest = Days.latest(...beforeTest);
      if (!test || test < earliest) {
        test = change.bloodTestDate = Days.latest(today, earliest);
        fixes.push({ id: "blood", text: `Book the rabies blood test for ${Days.words(test)} or later.` });
      }
      for (const rule of of("daysFromBloodTestToArrival")) waits.push(Days.add(test, rule.atLeast));
    }
    const arrival = Days.latest(trip.arrivalDate, ...waits);
    if (arrival !== trip.arrivalDate) {
      change.arrivalDate = arrival;
      fixes.push({ id: "arrival", text: `Arrive on ${Days.words(arrival)} or later.` });
    }
    return { works: !blocked.length, change, fixes, blocked };
  }
}
