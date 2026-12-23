// Reads a dog's details from a visitor's sentence, with plain patterns and no AI.
// It returns only what the words say. Anything unclear is left out, never guessed.
import { Days } from "../pet-rules.js";
import { LISTED, NOT_LISTED } from "../countries.js";
import { RuleReader } from "../rule-reader.js";

const ALSO = {
  indonesian: "ID", jakarta: "ID", bali: "ID", surabaya: "ID", bandung: "ID", usa: "US", "u.s.": "US", america: "US", "new york": "US", uk: "GB", "u.k.": "GB", britain: "GB", england: "GB",
  scotland: "GB", wales: "GB", london: "GB", "united kingdom": "GB", uae: "AE", dubai: "AE", "abu dhabi": "AE", tokyo: "JP", bangkok: "TH", manila: "PH", hanoi: "VN", "ho chi minh city": "VN",
  "kuala lumpur": "MY", sydney: "AU", melbourne: "AU", mumbai: "IN", delhi: "IN", beijing: "CN", shanghai: "CN", seoul: "KR", korea: "KR", turkey: "TR", istanbul: "TR", "sao paulo": "BR", "são paulo": "BR", cairo: "EG", bosnia: "BA",
};
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const MONTH = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export class Details {
  static PLACES = [...Object.entries({ ...LISTED, ...NOT_LISTED }).filter(([code]) => code !== "XX").map(([code, name]) => [name.replace(/ \(.*/, "").toLowerCase(), code]), ...Object.entries(ALSO)].sort((a, b) => b[0].length - a[0].length);
  static CARRIER = /\b(carrier|bag|crate|kennel|cage|container)\b/i;
  static SNUB = /\b(pugs?|french(?:ie|ies| bulldogs?)|bulldogs?|pekin[gn]ese|shih[ -]?tzus?|boston terriers?|boxers?|snub[- ]nosed|flat[- ]faced|brachycephalic)\b/i;

  /** :return: Only the fields the words give, as set_trip and check_dog take them. */
  static read(text, today = Days.today()) {
    const found = { ...Details.weights(text), ...Details.dates(text, today) };
    const country = Details.country(text);
    if (country) found.homeCountry = country;
    const snub = text.match(Details.SNUB);
    if (snub) found.snubNosed = !/\b(not|isn't|no)\b[^.,;]{0,12}$/i.test(text.slice(0, snub.index));
    if (/\bchip\w*\b[^.;]{0,25}\bafter\b[^.;]{0,25}\b(vaccin|rabies|shot|jab)/i.test(text)) found.chipFirst = false;
    else if (/\bchip\w*\b[^.;]{0,25}\b(before|first|same day)\b/i.test(text)) found.chipFirst = true;
    const name = text.match(/\b(?:called|named|name is|name's)\s+([A-Z][\p{L}'-]{0,23})/u);
    if (name) found.name = name[1];
    return found;
  }

  /** Each weight goes to the carrier when its own part of the sentence names one, else to the dog. */
  static weights(text) {
    const found = {};
    for (const part of text.split(/[.;!?](?!\d)|,(?!\d)|\band\b|\bplus\b|\bwith\b|\bin an?\b/i)) {
      const weights = RuleReader.weights(part);
      if (weights.length !== 1) continue;
      const field = Details.CARRIER.test(part) ? "carrierKg" : "dogKg";
      if (!(field in found)) found[field] = weights[0].kg;
    }
    return found;
  }

  static country(text) {
    let left = text.toLowerCase();
    // "not Singapore" and "to Amsterdam" are not where the dog lives.
    for (const [name, code] of Details.PLACES) {
      const at = left.search(new RegExp(`(?<![\\p{L}])${escape(name)}(?![\\p{L}])`, "u"));
      if (at < 0) continue;
      if (/\b(not|to|leave|leaving|instead of)\s+(in |from |the )?$/.test(left.slice(0, at))) { left = left.slice(0, at) + " ".repeat(name.length) + left.slice(at + name.length); continue; }
      return code;
    }
    return /\blives? in the us\b|\bfrom the us\b/.test(left) ? "US" : null;
  }

  static dates(text, today) {
    const found = {};
    const day = new RegExp(`(\\d{4}-\\d{2}-\\d{2})|\\b(\\d{1,2})(?:st|nd|rd|th)?(?: of)? (${MONTH})\\b(?:,? (\\d{4}))?|\\b(${MONTH}) (\\d{1,2})(?:st|nd|rd|th)?\\b(?:,? (\\d{4}))?|\\b(today|yesterday|tomorrow)\\b`, "gi");
    let from = 0;
    for (const match of text.matchAll(day)) {
      const before = text.slice(from, match.index);
      const after = text.slice(match.index + match[0].length, match.index + match[0].length + 30).split(/[.,;]|\band\b/)[0];
      from = match.index + match[0].length;
      const field = Details.dateField(before) || Details.dateField(after);
      if (!field) continue;
      const value = Details.day(match, today, field === "arrivalDate");
      if (value && !(field in found)) found[field] = value;
    }
    return found;
  }

  /** The last thing named before a date is what the date is about. */
  static dateField(words) {
    const kinds = { bloodTestDate: /\b(blood|titre|titer|sample)\b/gi, rabiesDate: /\b(vaccin\w*|rabies shot|rabies jab|jab|shot)\b/gi, arrivalDate: /\b(arriv\w*|fly\w*|flight|land\w*|travel\w*|leav\w*|go|going|trip)\b/gi };
    let best = null;
    for (const [field, pattern] of Object.entries(kinds)) for (const hit of words.matchAll(pattern)) if (!best || hit.index > best.at) best = { field, at: hit.index };
    return best?.field;
  }

  static day([, iso, dayA, monthA, yearA, monthB, dayB, yearB, word], today, future) {
    if (iso) return Days.valid(iso) ? iso : null;
    if (word) return Days.add(today, { today: 0, yesterday: -1, tomorrow: 1 }[word.toLowerCase()]);
    const month = String(MONTHS.findIndex((name) => name.startsWith((monthA || monthB).slice(0, 3).toLowerCase())) + 1).padStart(2, "0");
    const rest = `${month}-${(dayA || dayB).padStart(2, "0")}`;
    const year = Number(yearA || yearB);
    if (year) return Days.valid(`${year}-${rest}`) ? `${year}-${rest}` : null;
    // With no year: the next such day for an arrival, the last one for a vaccine or a test.
    const now = Number(today.slice(0, 4));
    const day = [now - 1, now, now + 1].map((y) => `${y}-${rest}`).filter((d) => Days.valid(d) && (future ? d >= today : d <= today));
    return (future ? day[0] : day.at(-1)) || null;
  }
}
