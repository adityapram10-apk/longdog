// What other sites may ask Longdog for. The check uses only what the caller sends and
// returns only arithmetic on it, so every site on the web may use it.
import { CheckSentences } from "../check-sentences.js";

export function registerActions(actions) {
  actions.register(CheckSentences.definition({ availability: "bridge", callerOrigins: ["*"] }));
}
