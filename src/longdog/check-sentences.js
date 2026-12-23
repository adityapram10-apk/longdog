// The check Longdog shares with every other site: give the sentences, get the verdict.
import { PetRules } from "./shared/pet-rules.js";
import { RuleReader } from "./shared/rule-reader.js";

export class CheckSentences {
  static definition(extra = {}) {
    return {
      name: "check_sentences",
      description: "Check one dog against weight limits written in pet policy sentences from any airlines or hotels. Reads each limit from the words, compares it by plain arithmetic and says which places refuse and by how much. Changes nothing. Use it for places that are not on this trip.",
      effect: "read",
      inputSchema: {
        type: "object", additionalProperties: false, required: ["dogKg", "carrierKg", "places"],
        properties: {
          dogKg: { type: "number", minimum: 0.5, maximum: 90, description: "The dog's own weight in kg." },
          carrierKg: { type: "number", minimum: 0, maximum: 40, description: "The empty carrier's weight in kg." },
          places: {
            type: "array", minItems: 1, maxItems: 8,
            items: {
              type: "object", additionalProperties: false, required: ["name", "kind", "sentence"],
              properties: {
                name: { type: "string", minLength: 1, maxLength: 40, description: "The place's name." },
                kind: { type: "string", enum: ["airline", "hotel"], description: "What it is." },
                sentence: { type: "string", minLength: 1, maxLength: 300, description: "The exact sentence with its weight limit." },
              },
            },
          },
        },
      },
      execute: CheckSentences.run,
      ...extra,
    };
  }

  static run({ dogKg, carrierKg, places }) {
    const answers = places.map(({ name, kind, sentence }) => {
      const read = RuleReader.read(sentence, kind);
      if (!read.ok) return { name, answer: "unclear", reason: read.reason };
      const { ok, why } = PetRules.check(read.rule, { dogKg, carrierKg });
      return { name, answer: ok ? "yes" : "no", reason: ok ? read.note : `${why}. ${read.note}` };
    });
    return { everyPlaceSaysYes: answers.every((item) => item.answer === "yes"), answers };
  }
}
