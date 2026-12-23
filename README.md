# Longdog

**[Try it live](https://longdog-trip.vercel.app)**

**Can your dog make the whole trip?** One flight says yes, the next says no, and you find out at the gate. Longdog asks every stop on the way for its own pet rule, shows which one refuses, and finds the smallest change that gets your dog there.

![Longdog](submission/thumbnail.png)

Built for the Open Agentic Web Challenge, on the [agentic-web](https://github.com/cognizant-ai-labs/agentic-web) starter kit.

## Five sites, not one

| Site | What it is |
| --- | --- |
| [Longdog](https://longdog-trip.vercel.app) | The trip checker. Its assistant can ask the four sites below. |
| [Kitebird Air](https://kitebird-air.vercel.app) | A fictional airline. Cabin limit: 8 kg with the carrier. |
| [Border Desk](https://border-desk-eight.vercel.app) | An independent guide to the EU's real entry rules for pet dogs. |
| [Noordvogel](https://noordvogel.vercel.app) | A fictional airline. Cabin limit: 7 kg with the carrier. |
| [Hotel Lindenpoort](https://hotel-lindenpoort.vercel.app) | A fictional hotel. One dog, up to 10 kg. |

Each site has its own origin, page, agent network, manifest and action bridge, and works alone.

## How it works

1. **The button.** "Ask all four stops" opens each site's action bridge and reads its rules, live. Nothing about the dog is sent.
2. **The chat, with no key.** A small script (`shared/helper/`) takes the AI model's place and runs the same agent networks. It asks each site's own agent, after you agree on a card, and puts the quoted sentence on the page. With your own AI key, a model of your choice does this instead.
3. **The page checks the quote.** A limit counts only if it is written in the quoted words (`shared/rule-reader.js`). Plain code then compares grams and days (`shared/pet-rules.js`).
4. **The smallest fix.** `shared/trip-planner.js` changes the carrier, never the dog's weight, and finds the earliest date. When no change helps, it says to pick another airline or hotel.

You can also paste a sentence from a real airline's or hotel's pet page and check that instead.

## Use it from your own site

Longdog shares one read, `check_sentences`, with every site: send a dog's weight and policy sentences, and get yes, no or unclear for each. The four partner sites share `get_pet_rules` and `check_dog` in the same way. The rule format is small enough to publish by hand:

```json
{ "id": "cabin-weight", "fact": "dogAndCarrierKg", "atMost": 7, "says": "Cabin dogs may weigh up to 7 kg together with their carrier." }
```

### A no-AI default for your agentic site

Most agentic sites stop at "add an API key". `shared/helper/endpoint.js` is an OpenAI-style chat endpoint with a script behind it instead of a model. Point `llm_router.base_url` at it, set `publisher_funded: true`, and visitors can use your agents at once, for free. To adapt it, keep `endpoint.js` and write your own `Helper.reply({ messages, tools })`, which returns `{ text }` or `{ calls }`.

## Security

- **A partner's reply is data.** The script takes one quoted sentence from it and nothing else. A test feeds it a hostile reply and checks that no rule or trip detail changes.
- **Every quote is checked.** The page refuses a sentence with no limit, or with two different ones. At the border it accepts only the EU rules it already knows.
- **Your key stays yours.** It goes only to the provider you choose. Our endpoint refuses any request that carries one.
- **You decide who is contacted.** Each partner needs your OK, and the card shows the exact question.

## Run it

Needs Node.js 22 or newer. There is nothing to install.

```shell
npm start   # builds and serves all five sites; open http://127.0.0.1:8790
npm test
```

One test tries more than 10,000 trips: every suggested fix must work, and a slightly smaller one must fail. The same idea runs live on the page, under "Does it hold up?".

`npm run build:live` builds for the addresses in `config/sites.json`.

## Limits

- Longdog reads weight limits, not every condition. Carrier size, breed lists and fees can still matter.
- The border check covers rabies vaccines, chips, blood tests and waiting days for a pet travelling with its owner into the EU. It does not cover the tapeworm treatment for Finland, Ireland, Malta and Northern Ireland, or a dog's minimum age of 12 weeks at vaccination.
- Rules change. Border rules were checked on 23 December 2026 against the [European Commission's page](https://food.ec.europa.eu/animals/live-animal-movements/dogs-cats-and-ferrets/bringing-pet-eu-non-eu-country_en) and [Regulation (EU) 2026/636](https://eur-lex.europa.eu/eli/reg_impl/2026/636/oj). This is not legal or veterinary advice.

## Licence

Apache-2.0. `shared/runtime/` and `tools/kit/` come from the agentic-web project, also Apache-2.0.
