// The four partner sites: words, looks and form. tools/build.mjs turns each into its own site.
const number = (id, label, value, step = 0.1) => `<label>${label}<input id="${id}" type="number" min="0" step="${step}" value="${value}" required></label>`;
const date = (id, label) => `<label>${label}<input id="${id}" type="date"></label>`;
const tick = (id, label, on = "") => `<label class="tick"><input id="${id}" type="checkbox"${on}> ${label}</label>`;
const FICTION = "This airline is fictional. The site was made for Longdog, a demo of websites that answer each other’s questions.";

export const PARTNER_SITES = {
  kitebird: {
    network: "kitebird_air", title: "Flying with your dog", contact: "Pet desk: open 08:00 to 20:00 Singapore time, on this page only.",
    lead: "Small dogs ride in the cabin, under the seat in front of you. Two dogs per flight, so tell us when you book.",
    role: "You help people who want to bring a dog on a Kitebird Air flight, with the cabin rule for dogs.", cannot: "book a flight, add a dog to a booking, or take dogs in the hold",
    form: number("dogKg", "Your dog, in kg", 6.2) + number("carrierKg", "The empty carrier, in kg", 1.4), note: FICTION,
    queries: ["How heavy can my dog be in the cabin?", "My dog is 6.2 kg and the carrier is 1.4 kg. Can she fly?", "Can you add my dog to my booking?"],
    look: { bg: "#fff4ee", ink: "#3b1020", main: "#d6336c", dark: "#a61e4d", panel: "#ffe0d1", font: "Bricolage+Grotesque:wght@400;600;800", family: "'Bricolage Grotesque'" },
    art: `<svg viewBox="0 0 420 300" aria-hidden="true"><path d="M210 18 330 130 210 236 90 130Z" fill="#d6336c"/><path d="M210 18V236M90 130H330" stroke="#fff4ee" stroke-width="7"/><path d="M210 236c-34 18 26 26-6 58" fill="none" stroke="#a61e4d" stroke-width="7" stroke-linecap="round"/></svg>`,
  },
  border: {
    network: "border_desk", title: "Bringing a dog into the EU", contact: "Questions about your own case go to the official vet who signs your certificate.",
    lead: "The entry rules for a pet dog travelling with its owner, in short sentences, each checked against the European Commission’s page.",
    role: "You help people bring a pet dog into the European Union, with the entry rules on chips, rabies vaccines, blood tests and waiting days.", cannot: "issue certificates, decide a real case, or speak for any government",
    form: `<label>Your dog lives in<select id="homeCountry">{{COUNTRIES}}</select></label>` + date("rabiesDate", "Rabies vaccine") + date("bloodTestDate", "Blood test, if any") + date("arrivalDate", "Arrival in the EU") + tick("chipFirst", "The chip came before the vaccine", " checked"),
    note: "An independent guide, not a government site. Rules checked on 23 December 2026. Confirm them before you travel.",
    queries: ["What is the main rule for bringing a dog into the EU?", "My dog lives in Indonesia and was vaccinated today. What else is needed?", "Can you issue the health certificate?"],
    look: { bg: "#e9f1ec", ink: "#10312a", main: "#0b6b57", dark: "#084c3e", panel: "#cfe3d8", font: "Public+Sans:wght@400;600;800", family: "'Public Sans'" },
    art: `<svg viewBox="0 0 420 300" aria-hidden="true"><rect x="110" y="20" width="200" height="262" rx="14" fill="#0b6b57"/><circle cx="210" cy="118" r="52" fill="none" stroke="#e9f1ec" stroke-width="7"/><path d="M186 104c0-20 48-20 48 0v26c0 20-48 20-48 0ZM186 104l-14 28M234 104l14 28" fill="none" stroke="#e9f1ec" stroke-width="7" stroke-linecap="round"/><path d="M150 212h120M150 238h78" stroke="#e9f1ec" stroke-width="7" stroke-linecap="round"/></svg>`,
  },
  noordvogel: {
    network: "noordvogel", title: "Dogs in the cabin", contact: "Pet line: open 07:00 to 22:00 Amsterdam time, on this page only.",
    lead: "Our aircraft are small and so is the space under the seat. Please weigh your dog in the carrier before you leave home.",
    role: "You help people who want to bring a dog on a Noordvogel flight within Europe, with the cabin rules for dogs.", cannot: "book a flight, add a dog to a booking, or make an exception",
    form: number("dogKg", "Dog, in kg", 6.2) + number("carrierKg", "Empty carrier, in kg", 1.4) + tick("snubNosed", "Snub-nosed breed"), note: FICTION,
    queries: ["What is the weight limit for a dog in the cabin?", "My pug weighs 5 kg and the carrier 1 kg. Can he fly with you?", "Can you make an exception for half a kilo?"],
    look: { bg: "#f2f6fb", ink: "#0d2138", main: "#e8590c", dark: "#b23f00", panel: "#d7e5f5", font: "Archivo:wdth,wght@112,400..800", family: "Archivo" },
    art: `<svg viewBox="0 0 420 300" aria-hidden="true"><path d="M20 190C120 170 150 60 260 60c70 0 90 40 140 44-50 6-70 24-92 62-34 58-120 74-190 44 44 0 70-14 84-34-60 30-120 28-182 14Z" fill="#0d2138"/><path d="M342 92l58 12-56 16Z" fill="#e8590c"/><circle cx="312" cy="92" r="6" fill="#f2f6fb"/></svg>`,
  },
  lindenpoort: {
    network: "hotel_lindenpoort", title: "Yes, bring the dog", contact: "Front desk: always open, on this page only.",
    lead: "A water bowl and a blanket wait in your room. The linden trees across the bridge are the best walk in the street.",
    role: "You help guests who want to stay at Hotel Lindenpoort in Amsterdam with a dog, with the rule for dogs in rooms.", cannot: "book a room, change a booking, or look after dogs",
    form: number("dogKg", "Your dog, in kg", 6.2), note: FICTION.replace("airline", "hotel"),
    queries: ["Can my dog stay in the room?", "Is a 12 kg dog all right?", "Can you book a room for us in March?"],
    look: { bg: "#fbf3d9", ink: "#2c2a12", main: "#5c6b14", dark: "#434f0c", panel: "#efe2ae", font: "Young+Serif&family=Figtree:wght@400;600", family: "Figtree", display: "'Young Serif'" },
    art: `<svg viewBox="0 0 420 300" aria-hidden="true"><path d="M130 290V120L210 40l80 80v170Z" fill="#8a3b1c"/><path d="M130 120h22V96h22V74h22V40h28v34h22v22h22v24h22" fill="#8a3b1c"/><path d="M184 290v-66a26 26 0 0 1 52 0v66Z" fill="#fbf3d9"/><path d="M160 140h30v40h-30ZM230 140h30v40h-30Z" fill="#fbf3d9"/><circle cx="350" cy="180" r="50" fill="#5c6b14"/><path d="M350 200v90" stroke="#2c2a12" stroke-width="10"/><circle cx="66" cy="196" r="42" fill="#5c6b14"/><path d="M66 212v78" stroke="#2c2a12" stroke-width="10"/></svg>`,
  },
};
