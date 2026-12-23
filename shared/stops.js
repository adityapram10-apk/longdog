// The rules each partner site publishes. Each site ships only its own entry (see tools/build.mjs).
import { LISTED } from "./countries.js";

const EC_PAGE = "https://food.ec.europa.eu/animals/live-animal-movements/dogs-cats-and-ferrets/bringing-pet-eu-non-eu-country_en";
const listed = { fact: "homeCountry", in: Object.keys(LISTED) };

export const STOPS = {
  kitebird: {
    id: "kitebird", kind: "airline", name: "Kitebird Air", part: "Singapore to Frankfurt", fictional: true, checked: "2026-12-23",
    rules: [
      { id: "cabin-weight", fact: "dogAndCarrierKg", atMost: 8, says: "Dogs fly in the cabin up to 8 kg, carrier included." },
    ],
  },
  border: {
    id: "border", kind: "border", name: "Border Desk", part: "Entering the EU at Frankfurt", fictional: false, checked: "2026-12-23", source: EC_PAGE,
    rules: [
      { id: "rabies-wait", fact: "daysFromRabiesToArrival", atLeast: 21, says: "At least 21 days must pass after the first rabies vaccination.", source: EC_PAGE },
      { id: "chip-first", fact: "chipFirst", mustBe: true, says: "The microchip must be in place before the rabies vaccine, or on the same day.", source: EC_PAGE },
      { id: "blood-test", fact: "daysFromRabiesToBloodTest", atLeast: 30, unless: listed, says: "Dogs from unlisted countries need a rabies blood test, taken at least 30 days after the vaccine.", source: EC_PAGE },
      { id: "blood-wait", fact: "daysFromBloodTestToArrival", atLeast: 90, unless: listed, says: "The blood sample must be at least 90 days old when the health certificate is issued.", source: EC_PAGE },
    ],
  },
  noordvogel: {
    id: "noordvogel", kind: "airline", name: "Noordvogel", part: "Frankfurt to Amsterdam", fictional: true, checked: "2026-12-23",
    rules: [
      { id: "cabin-weight", fact: "dogAndCarrierKg", atMost: 7, says: "Cabin dogs may weigh up to 7 kg together with their carrier." },
      { id: "snub-nosed", fact: "snubNosed", mustBe: false, says: "Snub-nosed breeds, such as pugs and French bulldogs, cannot fly with us." },
    ],
  },
  lindenpoort: {
    id: "lindenpoort", kind: "hotel", name: "Hotel Lindenpoort", part: "Four nights in Amsterdam", fictional: true, checked: "2026-12-23",
    rules: [
      { id: "room-weight", fact: "dogKg", atMost: 10, says: "One dog per room is welcome, up to 10 kg." },
    ],
  },
};
