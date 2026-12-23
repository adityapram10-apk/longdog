// Pet rules: a small open format for "will this place take this dog?", and the plain
// code that checks a trip against it. No AI, no network, no page. Every site here uses it.
//
// A stop publishes rules such as
//   {id: "cabin-weight", fact: "dogAndCarrierKg", atMost: 7, says: "Dogs fly in the cabin up to 7 kg, carrier included."}
// "says" is the sentence people read. "fact" names one thing about the trip (see facts()).
// A rule has exactly one test: atMost, atLeast or mustBe. "unless" skips a rule for some trips.

const DAY = 86400000;

/** Dates are "YYYY-MM-DD" strings everywhere, counted in UTC so no time zone moves them. */
export class Days {
  static number(date) {
    return Math.round(Date.parse(`${date}T00:00:00Z`) / DAY);
  }

  static between(from, to) {
    return Days.number(to) - Days.number(from);
  }

  static add(date, days) {
    return new Date((Days.number(date) + days) * DAY).toISOString().slice(0, 10);
  }

  static latest(...dates) {
    return dates.filter(Boolean).sort().at(-1);
  }

  static words(date) {
    return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  }

  /** The visitor's own calendar day. */
  static today() {
    const now = new Date();
    return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }

  static valid(date) {
    return /^\d{4}-\d{2}-\d{2}$/.test(date || "") && !Number.isNaN(Date.parse(`${date}T00:00:00Z`))
      && new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) === date;
  }
}

/** Weights are compared in whole grams, so 6.2 kg + 0.8 kg is exactly 7 kg. */
export const grams = (kg) => Math.round(kg * 1000);
export const kgText = (kg) => `${Number((grams(kg) / 1000).toFixed(2))} kg`;
const dayText = (days) => `${days} ${days === 1 ? "day" : "days"}`;

export class PetRules {
  /**
   * Turn a trip into the facts rules can ask about. A fact is null when the trip does not say.
   *
   * trip: {dogKg, carrierKg, snubNosed, chipFirst, homeCountry, rabiesDate, bloodTestDate, arrivalDate}
   */
  static facts(trip) {
    const gap = (from, to) => (from && to ? Days.between(from, to) : null);
    return {
      isADog: true,
      dogKg: trip.dogKg ?? null,
      dogAndCarrierKg: trip.dogKg == null || trip.carrierKg == null ? null : grams(trip.dogKg + trip.carrierKg) / 1000,
      snubNosed: trip.snubNosed ?? null,
      chipFirst: trip.chipFirst ?? null,
      homeCountry: trip.homeCountry ?? null,
      daysFromRabiesToArrival: gap(trip.rabiesDate, trip.arrivalDate),
      daysFromRabiesToBloodTest: gap(trip.rabiesDate, trip.bloodTestDate),
      daysFromBloodTestToArrival: gap(trip.bloodTestDate, trip.arrivalDate),
    };
  }

  static applies(rule, facts) {
    return !(rule.unless && rule.unless.in.includes(facts[rule.unless.fact]));
  }

  /** Check one rule: {id, says, ok, why}. "why" is a few words, such as "0.6 kg too heavy". */
  static check(rule, trip) {
    const facts = PetRules.facts(trip);
    const answer = (ok, why = "") => ({ id: rule.id, says: rule.says, ok, why });
    if (!PetRules.applies(rule, facts)) return answer(true);
    const value = facts[rule.fact];
    if (value === null || value === undefined) return answer(false, PetRules.MISSING[rule.fact] || "Not known yet");
    if ("mustBe" in rule) return value === rule.mustBe ? answer(true) : answer(false, PetRules.NOT[rule.fact] || "Not allowed");
    const weight = rule.fact.endsWith("Kg");
    if ("atMost" in rule) {
      const over = weight ? grams(value) - grams(rule.atMost) : value - rule.atMost;
      return over <= 0 ? answer(true) : answer(false, weight ? `${kgText(over / 1000)} too heavy` : `${dayText(over)} too late`);
    }
    const short = rule.atLeast - value;
    return short <= 0 ? answer(true) : answer(false, `${dayText(short)} too early`);
  }

  static MISSING = { daysFromRabiesToBloodTest: "No blood test yet", daysFromBloodTestToArrival: "No blood test yet", daysFromRabiesToArrival: "No rabies vaccine yet" };
  static NOT = { snubNosed: "No snub-nosed dogs", chipFirst: "Chip came after vaccine", isADog: "Takes no dogs" };

  /** Check every rule of one stop. "why" is the first refusal's. */
  static checkStop(stop, trip) {
    const results = stop.rules.map((rule) => PetRules.check(rule, trip));
    const no = results.filter((result) => !result.ok);
    return { id: stop.id, name: stop.name, ok: !no.length, why: no[0]?.why || "", says: (no[0] || results[0])?.says || "", results };
  }

  static checkTrip(stops, trip) {
    const answers = stops.map((stop) => PetRules.checkStop(stop, trip));
    return { ok: answers.every((answer) => answer.ok), refusals: answers.filter((answer) => !answer.ok).length, answers };
  }
}
