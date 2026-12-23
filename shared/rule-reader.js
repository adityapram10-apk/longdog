// Reads one sentence from a pet policy and turns it into a rule, or says why it cannot.
// It never guesses: the limit must be written in the sentence. This is what keeps an AI's
// answer honest, because the page only accepts a limit it can find in the quoted words.
import { grams } from "./pet-rules.js";

export class RuleReader {
  static KG_PER_LB = 0.45359237;
  static WEIGHT = /(\d+(?:[.,]\d+)?)\s*-?\s*(kg|kgs|kilos?|kilograms?|lbs?|pounds?)(?![a-z])/gi;
  static NO_DOGS = /\b(no|not|cannot|can't|don't|doesn't|never)\b[^.]{0,40}\b(pets?|dogs?|animals?)\b|\b(pets?|dogs?|animals?)\b[^.]{0,30}\b(not (?:allowed|accepted|permitted|welcome)|prohibited|forbidden)\b/i;
  static DOG_ALONE = /\b(excluding|excludes|without|not including|not counting)\b[^.]{0,20}\b(carrier|container|bag|kennel|crate|cage)\b/i;
  static WITH_CARRIER = /\b(carrier|container|bag|kennel|crate|cage|combined|total)\b/i;

  /**
   * :param sentence: The words copied from the policy.
   * :param place: "airline" or "hotel". It decides what an unclear weight means.
   * :return: {ok: true, rule, note} or {ok: false, reason}.
   */
  static read(sentence, place = "airline") {
    const says = String(sentence || "").replace(/\s+/g, " ").trim();
    if (!says) return { ok: false, reason: "Paste the sentence from the pet policy." };
    if (says.length > 300) return { ok: false, reason: "Paste one or two sentences, up to 300 characters." };
    const limits = RuleReader.weights(says);
    if (limits.length > 1) {
      return { ok: false, reason: `There are ${limits.length} different weights here (${limits.map((limit) => limit.text).join(", ")}). Paste only the sentence with the cabin limit.` };
    }
    if (!limits.length) {
      if (RuleReader.NO_DOGS.test(says)) return { ok: true, rule: { id: "no-dogs", fact: "isADog", mustBe: false, says }, note: "This sentence says no dogs." };
      return { ok: false, reason: "There is no weight in kg or lb in this sentence." };
    }
    const kg = limits[0].kg;
    if (kg <= 0 || kg > 100) return { ok: false, reason: `${limits[0].text} does not look like a pet weight limit.` };
    const alone = RuleReader.DOG_ALONE.test(says) || (place === "hotel" && !RuleReader.WITH_CARRIER.test(says));
    const stated = alone ? place === "hotel" || RuleReader.DOG_ALONE.test(says) : RuleReader.WITH_CARRIER.test(says);
    const what = alone ? "the dog alone" : "the dog and carrier together";
    return {
      ok: true,
      rule: { id: "weight", fact: alone ? "dogKg" : "dogAndCarrierKg", atMost: kg, says },
      note: `Read as up to ${limits[0].text} for ${what}.${stated ? "" : " The sentence does not mention the carrier, so Longdog counts it to be safe."}`,
    };
  }

  /** The different weights in a sentence. "8 kg (17 lb)" is one weight, not two. */
  static weights(text) {
    const found = [];
    for (const [whole, amount, unit] of text.matchAll(RuleReader.WEIGHT)) {
      const number = Number(amount.replace(",", "."));
      const pounds = /^(lb|pound)/i.test(unit);
      const kg = pounds ? Math.floor(number * RuleReader.KG_PER_LB * 10) / 10 : number;
      const same = found.find((other) => Math.abs(other.kg - kg) <= 0.04 * Math.max(other.kg, kg));
      if (!same) found.push({ kg, pounds, text: whole.trim() });
      // Between kg and its rounded pounds, trust the kg.
      else if (same.pounds && !pounds) Object.assign(same, { kg, pounds, text: whole.trim() });
    }
    return found.map(({ kg, text: shown }) => ({ kg: grams(kg) / 1000, text: shown }));
  }
}
