// Draws the trip and connects the controls. All rules live in trip-page.js and shared/.
import { Days, kgText } from "./shared/pet-rules.js";
import { RuleReader } from "./shared/rule-reader.js";
import { LISTED, NOT_LISTED } from "./shared/countries.js";
import { AskStops } from "./ask-stops.js";
import { TripPage } from "./trip-page.js";
import { Proof } from "./proof.js";

const $ = (id) => document.getElementById(id);
const NS = "http://www.w3.org/2000/svg";
const SEGMENT = 212;
const SEGMENTS_START = 152;

export class App {
  static page = null;
  /** How many body segments the dog shows. It is shorter only while the stops are being asked. */
  static shown = 4;
  static asking = false;

  static start() {
    App.page = new TripPage(App.draw);
    App.fillCountries();
    App.openSharedTrip();
    App.connect();
    App.draw();
  }

  static make(tag, text, className) {
    const element = document.createElement(tag);
    if (text !== undefined) element.textContent = text;
    if (className) element.className = className;
    return element;
  }

  static svg(tag, attributes, text) {
    const element = document.createElementNS(NS, tag);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    if (text !== undefined) element.textContent = text;
    return element;
  }

  static fillCountries() {
    const group = (label, countries, last) => {
      const element = document.createElement("optgroup");
      element.label = label;
      const entries = Object.entries(countries).sort((a, b) => (a[0] === last) - (b[0] === last) || a[1].localeCompare(b[1]));
      for (const [code, name] of entries) { const option = App.make("option", name); option.value = code; element.append(option); }
      return element;
    };
    $("homeCountry").append(group("No blood test needed", LISTED), group("Blood test needed", NOT_LISTED, "XX"));
  }

  static connect() {
    const set = (changes) => {
      const result = App.page.setTrip(changes);
      $("form-error").textContent = result.ok ? "" : result.reason;
    };
    for (const id of ["dogKg", "carrierKg"]) $(id).addEventListener("input", (event) => set({ [id]: Number(event.target.value) }));
    $("arrival").addEventListener("input", (event) => set({ arrivalDate: Days.add(App.page.today(), Number(event.target.value)) }));
    for (const id of ["name", "homeCountry", "rabiesDate", "bloodTestDate"]) $(id).addEventListener("change", (event) => set({ [id]: event.target.value }));
    for (const id of ["chipFirst", "snubNosed"]) $(id).addEventListener("change", (event) => set({ [id]: event.target.checked }));
    $("trip-form").addEventListener("submit", (event) => event.preventDefault());
    $("ask").addEventListener("click", App.ask);
    $("solve").addEventListener("click", () => { App.page.applyPlan(); $("form-error").textContent = ""; $("dog").scrollIntoView({ block: "center", behavior: App.calm() ? "auto" : "smooth" }); });
    $("share").addEventListener("click", App.share);
    $("calendar").addEventListener("click", App.saveCalendar);
    $("prove").addEventListener("click", App.prove);
    // Run the proof once, when the visitor gets to it.
    const watch = new IntersectionObserver((entries) => { if (entries.some((entry) => entry.isIntersecting)) { watch.disconnect(); App.prove(); } }, { threshold: 0.3 });
    watch.observe($("proof"));
    $("own-close").addEventListener("click", () => $("own").close());
    $("own-sentence").addEventListener("input", App.previewOwn);
    $("own-form").addEventListener("submit", App.saveOwn);
  }

  static calm() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  // ---- Drawing ----

  static draw() {
    const { page } = App;
    const { trip, name } = page;
    const result = page.result();
    const plan = page.plan();
    const verdict = result.ok ? "Yes, the whole way." : `Not yet. ${result.refusals} of 4 stops ${result.refusals === 1 ? "says" : "say"} no.`;

    $("dog-label").textContent = `${name} weighs`;
    $("more-label").textContent = `More about ${name}`;
    $("dogKg").max = Math.max(15, trip.dogKg);
    $("carrierKg").max = Math.max(4, trip.carrierKg);
    for (const id of ["dogKg", "carrierKg"]) { $(id).value = trip[id]; $(`${id}-text`).textContent = kgText(trip[id]); }
    const day = Days.between(page.today(), trip.arrivalDate);
    $("arrival").max = Math.max(page.needsBloodTest() ? 200 : 60, day);
    $("arrival").value = day;
    $("arrival-text").textContent = Days.words(trip.arrivalDate);
    for (const id of ["homeCountry", "rabiesDate"]) $(id).value = trip[id];
    $("name").value = name;
    $("bloodTestDate").value = trip.bloodTestDate || "";
    for (const id of ["chipFirst", "snubNosed"]) $(id).checked = trip[id];
    $("more").classList.toggle("no-blood", !page.needsBloodTest());
    $("card-verdict").textContent = App.asking ? "Asking the stops…" : verdict;
    $("card-verdict").classList.toggle("bad", !result.ok && !App.asking);
    $("verdict").textContent = verdict;

    App.drawDog(result);
    App.drawAnswers(result);

    $("fixes").replaceChildren(...(result.ok
      ? page.todo().map((step) => { const item = App.make("li"); item.append(App.make("strong", `${Days.words(step.date)}: ${step.title}. `), step.text); return item; })
      : [...plan.fixes, ...plan.blocked].map((fix) => App.make("li", fix.text))));
    $("solve").hidden = result.ok || !plan.fixes.length;
    $("solve").textContent = plan.works ? "Show the trip that works" : "Fix what can be fixed";
    $("calendar").hidden = !result.ok;
    $("share-note").textContent = "";
  }

  static drawDog(result) {
    const { shown } = App;
    const dog = $("dog");
    dog.style.setProperty("--back", `${(shown - 4) * SEGMENT}px`);
    dog.style.setProperty("--length", (800 - (4 - shown) * SEGMENT) / 800);
    dog.classList.toggle("happy", result.ok && shown === 4);
    $("segments").replaceChildren(...result.answers.slice(0, shown).map((answer, index) => {
      const group = App.svg("g", { class: "segment" });
      const x = SEGMENTS_START + index * SEGMENT;
      const middle = x + 104;
      if (!answer.ok) group.append(App.svg("rect", { x: x - 2, y: 87, width: 212, height: 96, fill: "#ffc93c" }), App.svg("rect", { x: x + 5, y: 93, width: 198, height: 84, rx: 12, fill: "#fff", stroke: "#c2201c", "stroke-width": 5, "stroke-dasharray": "14 10" }));
      const size = Math.min(25, 330 / answer.name.length);
      group.append(App.svg("text", { x: middle, y: answer.ok ? 144 : 130, "font-size": size, fill: answer.ok ? "#fff" : "#17306b", class: "words" }, answer.name));
      if (!answer.ok) group.append(App.svg("text", { x: middle, y: 158, "font-size": Math.min(21, 370 / answer.why.length), fill: "#8f1210", class: "words" }, answer.why));
      group.append(App.svg("text", { x: middle, y: 155, "font-size": 58, fill: answer.ok ? "#fff" : "#8f1210", class: "number" }, index + 1));
      return group;
    }));
    $("dog-title").textContent = `A very long dachshund. Each part of its body is one stop. ${result.answers.map((answer) => `${answer.name} says ${answer.ok ? "yes" : `no: ${answer.why}`}.`).join(" ")}`;
  }

  static drawAnswers(result) {
    const from = {
      saved: () => `Saved answer, ${Days.words("2026-12-23")}`,
      live: () => "Asked just now", agent: () => "Quoted by its assistant",
      yours: () => "Your sentence", unreachable: () => "No reply. This is the saved answer",
    };
    $("answers").replaceChildren(...result.answers.map((answer, index) => {
      const stop = App.page.stop(answer.id);
      const item = App.make("li");
      if (App.asking && index >= App.shown) item.className = "waiting";
      const change = App.make("button", stop.replaced ? `Go back to the sample ${stop.kind}` : `Use my own ${stop.kind}`, "link");
      change.type = "button";
      change.addEventListener("click", () => (stop.replaced ? App.page.resetStop(stop.id) : App.openOwn(stop)));
      item.append(App.make("h2", answer.name), App.make("p", stop.part, "part"), App.make("p", `“${answer.says}”`, "says"),
        App.make("p", answer.ok ? "Says yes" : `Says no: ${answer.why.charAt(0).toLowerCase()}${answer.why.slice(1)}`, answer.ok ? "yes" : "no"), App.make("p", from[stop.from](), "from"));
      if (stop.kind !== "border") item.append(change);
      return item;
    }));
  }

  // ---- Asking the partner sites ----

  static async ask() {
    if (App.asking) return;
    App.asking = true;
    $("ask").disabled = true;
    App.shown = 0;
    App.draw();
    const pause = (ms) => new Promise((next) => setTimeout(next, App.calm() ? 0 : ms));
    let reached = 0;
    let asked = 0;
    // A stop the visitor replaced has no site to ask, so its sentence stays.
    const waiting = App.page.stops.map((stop) => (stop.replaced ? null : AskStops.ask(stop.id).then((answer) => ({ answer }), (error) => ({ error }))));
    await pause(500);
    for (const [index, stop] of App.page.stops.entries()) {
      if (waiting[index]) {
        asked += 1;
        $("ask-note").textContent = `Asking ${stop.name}…`;
        const { answer, error } = await waiting[index];
        if (error) { console.warn(`${stop.name} did not answer:`, error); App.page.markUnreachable(stop.id); }
        else { App.page.useAnswer(answer); reached += 1; }
      }
      App.shown = index + 1;
      App.draw();
      await pause(650);
    }
    App.asking = false;
    $("ask").disabled = false;
    $("ask").textContent = "Ask them again";
    App.draw();
    $("ask-note").textContent = reached === asked ? `${reached} ${reached === 1 ? "site" : "sites"} answered. Nothing about ${App.page.name} was sent.` : `${reached} of ${asked} sites answered. The others show their saved answer.`;
  }

  // ---- The visitor's own airline or hotel ----

  static openOwn(stop) {
    App.ownStop = stop.id;
    $("own-heading").textContent = `Use my own ${stop.kind}`;
    $("own-name").value = "";
    $("own-sentence").value = "";
    $("own-result").textContent = "";
    $("own").showModal();
  }

  static previewOwn() {
    const read = RuleReader.read($("own-sentence").value, App.page.stop(App.ownStop).kind);
    $("own-result").textContent = $("own-sentence").value.trim() ? read.note || read.reason : "";
  }

  static saveOwn(event) {
    event.preventDefault();
    const name = $("own-name").value.trim();
    if (!name) { $("own-result").textContent = "Give its name first."; $("own-name").focus(); return; }
    const result = App.page.useSentence(App.ownStop, $("own-sentence").value, name);
    if (!result.ok) { $("own-result").textContent = result.reason; $("own-sentence").focus(); return; }
    $("own").close();
  }

  // ---- Sharing and the calendar ----

  /** The trip travels after the "#", so it never reaches a server. */
  static tripLink() {
    const { trip, name } = App.page;
    const link = new URL(location.href);
    link.hash = new URLSearchParams({ trip: 1, name, ...trip, bloodTestDate: trip.bloodTestDate || "" }).toString();
    return link.href;
  }

  static openSharedTrip() {
    const given = new URLSearchParams(location.hash.slice(1));
    if (!given.has("trip")) return;
    const number = (key) => (given.has(key) ? Number(given.get(key)) : undefined);
    const yes = (key) => (given.has(key) ? given.get(key) === "true" : undefined);
    const text = (key) => given.get(key) ?? undefined;
    const result = App.page.setTrip({
      name: text("name"), dogKg: number("dogKg"), carrierKg: number("carrierKg"), snubNosed: yes("snubNosed"), chipFirst: yes("chipFirst"),
      homeCountry: text("homeCountry"), rabiesDate: text("rabiesDate"), bloodTestDate: text("bloodTestDate"), arrivalDate: text("arrivalDate"),
    });
    if (!result.ok) $("form-error").textContent = `This link could not be opened. ${result.reason}`;
  }

  static async share() {
    const link = App.tripLink();
    try {
      await navigator.clipboard.writeText(link);
      $("share-note").textContent = "Link copied.";
    } catch {
      history.replaceState(null, "", link);
      $("share-note").textContent = "The link is in your address bar now.";
    }
  }

  static calendarText() {
    const plain = (text) => text.replace(/[\\;,]/g, "\\$&");
    const stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, "");
    const events = App.page.todo().map((step, index) => [
      "BEGIN:VEVENT", `UID:${step.date}-${index}@longdog`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${step.date.replaceAll("-", "")}`,
      `SUMMARY:${plain(`${App.page.name}: ${step.title}`)}`, `DESCRIPTION:${plain(step.text)}`, "END:VEVENT",
    ].join("\r\n"));
    return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Longdog//EN", ...events, "END:VCALENDAR", ""].join("\r\n");
  }

  static saveCalendar() {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([App.calendarText()], { type: "text/calendar" }));
    link.download = "longdog-trip.ics";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  // ---- Proof ----

  static async prove() {
    $("prove").disabled = true;
    const show = (count) => { for (const key of ["total", "fine", "fixed", "blocked", "wrong"]) $(`tally-${key}`).textContent = count[key].toLocaleString("en-GB"); };
    await Proof.run(App.page.stops, App.page.today(), show);
    $("prove").disabled = false;
  }
}

App.start();
