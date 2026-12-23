// The page's proof: try thousands of trips in the visitor's own browser. For each one that
// can be fixed, the fix must work, and a change one step smaller must fail.
import { Days, PetRules } from "./shared/pet-rules.js";
import { TripPlanner } from "./shared/trip-planner.js";

export class Proof {
  static *trips(today) {
    const vaccine = Days.add(today, -4);
    for (let dog = 20; dog <= 120; dog += 4) for (let bag = 6; bag <= 30; bag += 2) for (const homeCountry of ["SG", "ID"])
      for (const chipFirst of [true, false]) for (const snubNosed of [false, true]) for (const wait of [5, 14, 20, 21, 45, 130]) {
        yield { dogKg: dog / 10, carrierKg: bag / 10, homeCountry, chipFirst, snubNosed, rabiesDate: vaccine, bloodTestDate: null, arrivalDate: Days.add(vaccine, wait) };
      }
  }

  /** Check one trip: "fine", "fixed", "blocked" or "wrong". */
  static one(stops, trip, today) {
    if (PetRules.checkTrip(stops, trip).ok) return "fine";
    const { works, change } = TripPlanner.plan(stops, trip, today);
    const fixed = { ...trip, ...change };
    const passes = (over = {}) => PetRules.checkTrip(stops, { ...fixed, ...over }).ok;
    if (!works) return passes() ? "wrong" : "blocked";
    if (!passes()) return "wrong";
    if (change.carrierKg !== undefined && passes({ carrierKg: change.carrierKg + 0.1 })) return "wrong";
    if (change.arrivalDate && passes({ arrivalDate: Days.add(change.arrivalDate, -1) })) return "wrong";
    return "fixed";
  }

  /** Check every trip, a slice at a time so the page stays usable. */
  static async run(stops, today, onProgress) {
    const count = { fine: 0, fixed: 0, blocked: 0, wrong: 0, total: 0 };
    let slice = performance.now();
    for (const trip of Proof.trips(today)) {
      count[Proof.one(stops, trip, today)] += 1;
      count.total += 1;
      if (performance.now() - slice > 12) {
        onProgress(count);
        await new Promise((next) => setTimeout(next));
        slice = performance.now();
      }
    }
    onProgress(count);
    return count;
  }
}
