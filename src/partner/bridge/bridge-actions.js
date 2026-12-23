// What other sites may ask. Both reads return only what the public page shows, so every
// site on the web may use them.
import { PET_DESK } from "../desk.js";

export function registerActions(actions) {
  PET_DESK.register(actions, { availability: "bridge", callerOrigins: ["*"] });
}
