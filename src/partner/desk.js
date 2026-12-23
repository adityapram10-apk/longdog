// One stop's rules and its check, with no page, so the action bridge can use them too.
import { STOP } from "./stop.js";
import { Days, PetRules } from "./shared/pet-rules.js";
import { LISTED, NOT_LISTED } from "./shared/countries.js";
import { SITE } from "./site-info.js";

const FIELDS = {
  dogKg: { type: "number", minimum: 0.5, maximum: 90, description: "The dog's own weight in kg." },
  carrierKg: { type: "number", minimum: 0, maximum: 40, description: "The empty carrier's weight in kg." },
  snubNosed: { type: "boolean", description: "True for breeds such as pugs and French bulldogs." },
  homeCountry: { type: "string", enum: [...Object.keys(LISTED), ...Object.keys(NOT_LISTED)], description: "Country the dog comes from, as a two-letter code. XX for one not in this list." },
  chipFirst: { type: "boolean", description: "True when the microchip was in place before the rabies vaccine." },
  rabiesDate: { type: "string", format: "date", description: "Day of the first rabies vaccination, YYYY-MM-DD." },
  bloodTestDate: { type: "string", format: "date", description: "Day of the rabies blood sample, YYYY-MM-DD. Leave out if there is none." },
  arrivalDate: { type: "string", format: "date", description: "Day the dog arrives in the EU, YYYY-MM-DD." },
};
const NEEDS = {
  dogKg: ["dogKg"], dogAndCarrierKg: ["dogKg", "carrierKg"], snubNosed: ["snubNosed"], chipFirst: ["chipFirst"],
  daysFromRabiesToArrival: ["rabiesDate", "arrivalDate"], daysFromRabiesToBloodTest: ["homeCountry", "rabiesDate"], daysFromBloodTestToArrival: ["homeCountry", "arrivalDate"],
};
const ASK = { dogKg: "the dog's weight", carrierKg: "the carrier's weight", snubNosed: "whether the dog is snub-nosed", homeCountry: "where the dog lives", chipFirst: "whether the chip came first", rabiesDate: "the rabies vaccination day", arrivalDate: "the arrival day" };

export class PetDesk {
  /** The details this stop's rules need, plus the optional blood test day at the border. */
  required() {
    return [...new Set(STOP.rules.flatMap((rule) => NEEDS[rule.fact]))];
  }

  fields() {
    return this.required().includes("homeCountry") ? [...this.required(), "bloodTestDate"] : this.required();
  }

  getPetRules() {
    return { today: Days.today(), stop: STOP, contact: SITE.contact, page: SITE.page, note: SITE.note };
  }

  checkDog(args) {
    const missing = this.required().filter((field) => args[field] === undefined || args[field] === "");
    if (missing.length) return { ok: false, reasons: [`Please add ${missing.map((field) => ASK[field]).join(", ")}.`], missing };
    for (const field of ["rabiesDate", "bloodTestDate", "arrivalDate"]) {
      if (args[field] && !Days.valid(args[field])) return { ok: false, reasons: ["Give real dates, such as 2027-03-14."], missing: [field] };
    }
    const { ok, results } = PetRules.checkStop(STOP, args);
    return { ok, reasons: results.filter((rule) => !rule.ok).map((rule) => `${rule.why}. ${rule.says}`), missing: [] };
  }

  /** The two reads, for the page's own assistant and, with "extra", for other sites. */
  register(actions, extra = {}) {
    actions.register({
      name: "get_pet_rules",
      description: "Read this site's dog rules in their exact words, with today's date, contact details and the page's link. Call it before answering any question about the rules.",
      effect: "read",
      inputSchema: { type: "object", additionalProperties: false, properties: {} },
      execute: () => this.getPetRules(),
      ...extra,
    });
    actions.register({
      name: "check_dog",
      description: "Check one dog against this site's rules. Changes nothing. Returns ok, or the reasons it is refused. Ask the visitor for a detail you do not have.",
      effect: "read",
      inputSchema: { type: "object", additionalProperties: false, properties: Object.fromEntries(this.fields().map((field) => [field, FIELDS[field]])) },
      execute: (args) => this.checkDog(args),
      ...extra,
    });
  }
}

export const PET_DESK = new PetDesk();
