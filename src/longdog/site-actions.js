// What the assistant can do on this page. Each action wraps a TripPage method that the
// page's own controls use too. agent-manifest.json loads this module.
import { App } from "./app.js";
import { CheckSentences } from "./check-sentences.js";
import { LISTED, NOT_LISTED } from "./shared/countries.js";

const object = (properties, required = []) => ({ type: "object", additionalProperties: false, required, properties });
const date = (description) => ({ type: "string", format: "date", description: `${description}, YYYY-MM-DD.` });

export function registerActions(actions) {
  actions.register({
    name: "get_trip",
    description: "Read the trip on the page: today's date, the dog, each stop's rules and links, which stops say no and why, the smallest change that works, and the papers needed. Call it before answering about the trip, and again in each turn that needs it: the visitor can also use the page.",
    effect: "read",
    inputSchema: object({}),
    execute: () => App.page.getTrip(),
  });
  actions.register({
    name: "set_trip",
    description: "Change the dog or the dates on the page. Call it only when the visitor asks or gives new details, with just the fields they gave. Convert pounds to kg first. Returns the new verdict, or ok false with a reason.",
    effect: "write",
    inputSchema: object({
      name: { type: "string", minLength: 1, maxLength: 24, description: "The dog's name." },
      dogKg: { type: "number", minimum: 0, maximum: 200, description: "The dog's own weight in kg." },
      carrierKg: { type: "number", minimum: 0, maximum: 200, description: "The empty carrier's weight in kg." },
      snubNosed: { type: "boolean", description: "True for breeds such as pugs and French bulldogs." },
      chipFirst: { type: "boolean", description: "True when the microchip was in place before the rabies vaccine." },
      homeCountry: { type: "string", enum: [...Object.keys(LISTED), ...Object.keys(NOT_LISTED)], description: "Country the dog comes from, as a two-letter code. XX for one not in this list." },
      rabiesDate: date("Day of the first rabies vaccination"),
      bloodTestDate: date("Day of the rabies blood sample"),
      arrivalDate: date("Day the dog arrives in the EU"),
    }),
    execute: (args) => App.page.setTrip(args),
  });
  actions.register({
    name: "record_answer",
    description: "Put a stop's own words on the page. Call it only when the visitor asks to ask the stops or gives a policy sentence, once per stop, with the exact sentence that holds its limit. The page reads the limit from the words and refuses a sentence without one. Give name only to replace the stop with the visitor's own airline or hotel. Returns the new verdict.",
    effect: "write",
    inputSchema: object({
      stop: { type: "string", enum: App.page.stops.map((stop) => stop.id), description: "Stop id from website_get_trip." },
      sentence: { type: "string", minLength: 1, maxLength: 300, description: "The exact sentence, word for word." },
      name: { type: "string", minLength: 1, maxLength: 40, description: "The visitor's own airline or hotel. Leave out for the stop already there." },
    }, ["stop", "sentence"]),
    execute: ({ stop, sentence, name }) => App.page.useSentence(stop, sentence, name, name ? "yours" : "agent"),
  });
  actions.register(CheckSentences.definition());
}
