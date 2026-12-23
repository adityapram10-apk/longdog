// Asks a partner site for its pet rules, live, through that site's own action bridge. This
// is the same bridge the assistant uses, but no AI model and no key are involved.
// Nothing about the dog is sent: the partner returns its rules and the checking is done here.
import { ActionBridgeClient } from "./runtime/action-transport.js";
import { PARTNERS } from "./partners.js";

export class AskStops {
  static ACTION = "get_pet_rules";
  static FACTS = ["isADog", "dogKg", "dogAndCarrierKg", "snubNosed", "chipFirst", "daysFromRabiesToArrival", "daysFromRabiesToBloodTest", "daysFromBloodTestToArrival"];

  /**
   * :return: A promise of the stop as its site publishes it now.
   * :raises Error: When the site does not answer or its answer is not a set of pet rules.
   */
  static async ask(id) {
    const partner = PARTNERS[id];
    const client = new ActionBridgeClient(`${partner.origin}/bridge/action-bridge.html`, partner.name);
    try {
      await client.connect();
      const answer = await client.request("execute", { name: AskStops.ACTION, args: {}, requestId: crypto.randomUUID() });
      return AskStops.checked(answer.stop, id);
    } finally {
      client.dispose();
    }
  }

  /** Keep only the fields Longdog uses, and refuse anything that is not a known rule. */
  static checked(stop, id) {
    if (!stop || stop.id !== id || !Array.isArray(stop.rules) || !stop.rules.length || stop.rules.length > 20) throw new Error("The site did not return its pet rules.");
    const rules = stop.rules.map((rule) => {
      const tests = ["atMost", "atLeast", "mustBe"].filter((test) => test in rule);
      const value = rule[tests[0]];
      const fits = tests[0] === "mustBe" ? typeof value === "boolean" : Number.isFinite(value) && value >= 0;
      if (tests.length !== 1 || !fits || !AskStops.FACTS.includes(rule.fact) || typeof rule.says !== "string" || !rule.says || rule.says.length > 300) {
        throw new Error("The site returned a rule Longdog cannot check.");
      }
      const clean = { id: String(rule.id), fact: rule.fact, [tests[0]]: value, says: rule.says };
      if (rule.unless) {
        if (rule.unless.fact !== "homeCountry" || !Array.isArray(rule.unless.in)) throw new Error("The site returned a rule Longdog cannot check.");
        clean.unless = { fact: "homeCountry", in: rule.unless.in.map(String) };
      }
      return clean;
    });
    return { id, kind: String(stop.kind), name: String(stop.name).slice(0, 40), part: String(stop.part).slice(0, 60), rules };
  }
}
