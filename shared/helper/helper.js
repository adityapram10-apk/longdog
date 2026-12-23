// The built-in helper: a small script that takes the model's place when a visitor has no
// AI key. It gets the same messages and tools as a model, picks the same tools, and writes
// its answer only from their results. No AI runs, here or anywhere else.
//
// It cannot be talked into anything: words from a visitor or a partner site only ever match
// patterns. From a partner's reply it takes one quoted sentence, which the page then checks.
import { Details } from "./details.js";
import { Days } from "../pet-rules.js";
import { RuleReader } from "../rule-reader.js";

const STOPS = {
  kitebird_air: { id: "kitebird", name: "Kitebird Air", words: /\bkitebird\b|\bfirst (?:flight|airline)\b/i },
  border_desk: { id: "border", name: "Border Desk", words: /\bborder\b/i },
  noordvogel: { id: "noordvogel", name: "Noordvogel", words: /\bnoordvogel\b|\bsecond (?:flight|airline)\b/i },
  hotel_lindenpoort: { id: "lindenpoort", name: "Hotel Lindenpoort", words: /\blindenpoort\b|\bthe hotel\b/i },
};
export const RULE_QUESTION = "What is your main rule for dogs? Give the exact sentence with its limit.";
const CANNOT = /\b(book|buy|pay|reserve|cancel|refund|issue|exception)\b|\badd my dog\b/i;
const CHECK = /\b(whole trip|make it|can (?:he|she|it|they|we|i|my)|work|works|smallest|change|verdict|what if|when could|check|trip|stop|fix|allowed|papers?|documents?|need|rules?)\b/i;
const list = (items) => items.map((item) => `- ${item}`).join("\n");
const sentence = (text) => (/[.!?]$/.test(text) ? text : `${text}.`);

export class Helper {
  static MODEL = "longdog-helper-script-no-ai";
  static LIMIT = "I am this site's built-in helper: a small script, not an AI.";

  /**
   * :param messages: The conversation, in the OpenAI format.
   * :param tools: The tools the runtime offers, in the OpenAI format.
   * :return: {text} for an answer, or {calls: [{name, args}]}.
   */
  static reply({ messages = [], tools = [] }, today = Days.today()) {
    const offered = new Set(tools.map((tool) => tool?.function?.name));
    const at = messages.findLastIndex((message) => message?.role === "user");
    const asked = Helper.text(messages[at]?.content);
    const done = messages.slice(at + 1).filter((message) => message?.role === "tool").map((message) => ({ name: message.name || Helper.nameOf(messages, message.tool_call_id), content: Helper.text(message.content) }));
    const takes = Object.keys(tools.find((tool) => tool?.function?.name === "website_check_dog")?.function.parameters?.properties || {});
    const turn = { asked, done, offered, today, takes, result: (name) => Helper.result(done.findLast((item) => item.name === name)?.content) };
    if (offered.has("website_get_trip")) return Helper.trip(turn);
    if (offered.has("website_get_pet_rules")) return Helper.desk(turn);
    return { text: `${Helper.LIMIT} I only know the Longdog sites.` };
  }

  static text(content) {
    return typeof content === "string" ? content : Array.isArray(content) ? content.map((part) => part?.text || "").join(" ") : "";
  }

  static nameOf(messages, id) {
    return messages.flatMap((message) => message?.tool_calls || []).find((call) => call.id === id)?.function?.name;
  }

  /** A site action's own result, or {ok: false, reason} when it did not run. */
  static result(content) {
    if (content === undefined) return undefined;
    try {
      const receipt = JSON.parse(content);
      if (receipt?.result && typeof receipt.result === "object") return receipt.result;
      return { ok: false, reason: receipt?.message || "The page did not answer." };
    } catch {
      return { ok: false, reason: "The page did not answer." };
    }
  }

  // Longdog's own assistant.

  static trip(turn) {
    const { asked, done, offered, today } = turn;
    const ran = (name) => done.some((item) => item.name === name);
    const partners = Object.keys(STOPS).filter((name) => offered.has(name));
    const read = { calls: [{ name: "website_get_trip", args: {} }] };

    const own = Helper.ownSentence(asked);
    if (own) {
      if (!ran("website_record_answer")) return { calls: [{ name: "website_record_answer", args: own }] };
      const out = turn.result("website_record_answer");
      return { text: out.ok ? `${out.note}\n\n${Helper.verdict(out)}` : `I did not use that sentence. ${sentence(out.reason)}` };
    }

    const wanted = Helper.stopsAsked(asked, partners);
    if (wanted.length) {
      const missing = wanted.filter((name) => !ran(name));
      if (missing.length) return { calls: missing.map((name) => ({ name, args: { request: RULE_QUESTION } })) };
      const answers = wanted.map((name) => ({ stop: STOPS[name], quote: Helper.quote(done.find((item) => item.name === name).content) }));
      const quoted = answers.filter((answer) => answer.quote);
      const recorded = done.filter((item) => item.name === "website_record_answer").map((item) => Helper.result(item.content));
      if (quoted.length && !recorded.length) return { calls: quoted.map(({ stop, quote }) => ({ name: "website_record_answer", args: { stop: stop.id, sentence: quote } })) };
      if (!quoted.length && !ran("website_get_trip")) return read;
      const lines = answers.map((answer) => {
        if (!answer.quote) return `**${answer.stop.name}** did not answer, so I kept its saved rule.`;
        const saved = recorded[quoted.indexOf(answer)];
        return `**${answer.stop.name}**: “${answer.quote}”${saved?.ok ? "" : ` The page did not accept this: ${sentence(saved?.reason || "it gave no reason")}`}`;
      });
      const latest = recorded.findLast((item) => item.ok) || turn.result("website_get_trip");
      return { text: `${list(lines)}${latest?.stops ? `\n\n${Helper.verdict(latest)}` : ""}` };
    }

    if (CANNOT.test(asked)) {
      if (!ran("website_get_trip")) return read;
      const now = turn.result("website_get_trip");
      return { text: `I cannot do that here. Longdog only checks the rules. Each stop's own site:\n${list((now.stops || []).filter((stop) => stop.link).map((stop) => `[${stop.name}](${stop.link})`))}` };
    }

    const details = Details.read(asked, today);
    if (Object.keys(details).length) {
      if (!ran("website_set_trip")) return { calls: [{ name: "website_set_trip", args: details }] };
      const out = turn.result("website_set_trip");
      return { text: out.ok ? `I put that on the page.\n\n${Helper.verdict(out)}` : `I changed nothing. ${sentence(out.reason)}` };
    }

    if (/\b(apply|use|make|do|show)\b[^.?]*\b(that|it|change|fix|works?)\b/i.test(asked) && !/^(what|which|how|can|does|do)\b/i.test(asked.trim())) {
      if (!ran("website_get_trip")) return read;
      const now = turn.result("website_get_trip");
      const change = now.smallestChange || {};
      if (!Object.keys(change).length) return { text: Helper.verdict(now) };
      if (!ran("website_set_trip")) return { calls: [{ name: "website_set_trip", args: change }] };
      const out = turn.result("website_set_trip");
      return { text: out.ok ? `Done.\n\n${Helper.verdict(out)}` : `I changed nothing. ${sentence(out.reason)}` };
    }

    if (CHECK.test(asked)) return ran("website_get_trip") ? { text: Helper.verdict(turn.result("website_get_trip")) } : read;
    return { text: `${Helper.LIMIT} Try one of these:\n${list(["Ask all four stops", "My dog is 5 kg and the carrier is 1 kg", "We live in Jakarta, not Singapore", "My airline says: Pets up to 8 kg including the carrier may travel in the cabin."])}\n\nFor free conversation, add your own AI key in the settings below.` };
  }

  /** A pet policy sentence the visitor pasted, and the stop it replaces. */
  static ownSentence(asked) {
    const match = asked.match(/\b(airline|hotel)(?:'s [\w ]{1,20})?\s+(?:says|said|writes|states|rule is)\s*:?\s*["“]?([^"”]+)/i);
    if (!match) return null;
    const hotel = match[1].toLowerCase() === "hotel";
    const all = match[2].split(/(?<=[.!?])\s+/);
    const says = (all.find((part) => RuleReader.weights(part).length) || all[0]).trim().slice(0, 300);
    if (!says) return null;
    const stop = hotel ? "lindenpoort" : /\bnoordvogel\b|\bsecond\b/i.test(asked) ? "noordvogel" : "kitebird";
    return { stop, sentence: says, name: hotel ? "Your hotel" : "Your airline" };
  }

  static stopsAsked(asked, partners) {
    if (!/\b(ask|asking|contact|call|query)\b/i.test(asked) && !/\bpartner site\b/i.test(asked)) return [];
    const named = partners.filter((name) => STOPS[name].words.test(asked));
    if (named.length) return named;
    return /\b(all|every|each|four|stops?|them|sites?|airlines?)\b/i.test(asked) ? partners : [];
  }

  /** The first quoted sentence in a partner's reply. The page decides whether it holds a limit. */
  static quote(content) {
    if (/^(The user declined|Skipped|Error)/.test(content)) return null;
    let text = content;
    try {
      const reply = JSON.parse(content);
      text = typeof reply === "string" ? reply : String(reply?.text ?? reply?.answer ?? reply?.result ?? "");
    } catch { /* plain text */ }
    return text.match(/["“]([^"“”]{8,300})["”]/)?.[1].trim() || null;
  }

  static verdict(now) {
    if (!now?.stops) return "I could not read the trip. Please use the controls at the top of the page.";
    const name = now.dog.name;
    if (now.wholeTripWorks) {
      return `**Yes, ${name} can make the whole trip**, arriving on ${Days.words(now.dog.arrivalDate)}.${now.papers?.length ? `\n\nTo do:\n${list(now.papers.map((step) => `${Days.words(step.date)}: ${step.title}`))}` : ""}`;
    }
    const no = now.stops.filter((stop) => !stop.saysYes);
    const parts = [`**Not yet.** ${no.length} of ${now.stops.length} stops ${no.length === 1 ? "says" : "say"} no:\n${list(no.map((stop) => `**${stop.name}**: ${sentence(stop.reason)}`))}`];
    if (now.cannotBeFixed?.length) parts.push(`No small change helps here:\n${list(now.cannotBeFixed)}`);
    if (now.whatWouldWork?.length) parts.push(`The smallest change ${now.cannotBeFixed?.length ? "for the rest" : "that works"}:\n${list(now.whatWouldWork)}`);
    if (now.whatWouldWork?.length && !now.cannotBeFixed?.length) parts.push("Say “apply that change” and I will put it on the page.");
    return parts.join("\n\n");
  }

  // A partner site's assistant.

  static desk(turn) {
    const { asked, done, today, offered } = turn;
    const ran = (name) => done.some((item) => item.name === name);
    const details = Object.fromEntries(Object.entries(Details.read(asked, today)).filter(([field]) => turn.takes.includes(field)));
    if (!CANNOT.test(asked) && Object.keys(details).length && offered.has("website_check_dog")) {
      if (!ran("website_check_dog")) return { calls: [{ name: "website_check_dog", args: details }] };
      const out = turn.result("website_check_dog");
      if (out.ok) return { text: "Yes. This dog passes our rules." };
      return { text: out.missing?.length ? out.reasons.join(" ") : `No.\n${list(out.reasons || [sentence(out.reason)])}` };
    }
    if (!CANNOT.test(asked) && !/\b(dogs?|pets?|rules?|limit|weigh\w*|heavy|cabin|room|vaccin\w*|chip|rabies|blood|contact|help|tools?)\b/i.test(asked)) {
      return { text: `${Helper.LIMIT} Ask me about our dog rules, or tell me about your dog.` };
    }
    if (!ran("website_get_pet_rules")) return { calls: [{ name: "website_get_pet_rules", args: {} }] };
    const out = turn.result("website_get_pet_rules");
    if (!out.stop) return { text: "I could not read our rules. They are on this page." };
    if (CANNOT.test(asked)) return { text: `I cannot do that here. ${out.contact} Our rule: “${out.stop.rules[0].says}”` };
    const [main, ...rest] = out.stop.rules;
    return { text: `“${main.says}”${rest.length ? `\n\nAlso:\n${list(rest.map((rule) => rule.says))}` : ""}` };
  }
}
