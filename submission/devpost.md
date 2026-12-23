**Tagline:** Can your dog make the whole trip? Longdog asks every airline, border and hotel before you book.

## Inspiration

A dog trip breaks at its strictest stop. One flight takes a dog and carrier up to 8 kg, the next stops at 7 kg, and the border counts days since a vaccine. Each rule sits on a different website, and nobody checks them together until the gate.

## What it does

Longdog asks each stop's own website for its pet rule and draws the trip as one very long dachshund. Every stop that says yes is a piece of its body. Every stop that says no is a gap, with the reason: "0.6 kg too heavy", "7 days too early".

Then it finds the smallest change that works, such as a lighter carrier or a later day, and lists the papers with dates for your calendar. If no change can help, it says so and tells you to pick another airline or hotel.

The border rules are the EU's real ones. Change Mochi's home from Singapore to Indonesia and the trip needs a rabies blood test and about three more months. You can also paste a sentence from a real airline's pet page and check that.

## Why agents

Each rule belongs to a different business, and no single site has all of them. A normal page can only show its own. Here every stop has its own agent that answers for itself, and Longdog's agent asks them one by one, with your OK. You can then change something in plain words, such as "We live in Jakarta, not Singapore", and the whole trip is checked again.

## How we built it

Five linked open agentic websites, each on its own origin with its own agent network, manifest and action bridge:

- **Longdog**, the trip checker
- **Kitebird Air** and **Noordvogel**, two fictional airlines with different cabin limits
- **Border Desk**, an independent guide to the EU's real entry rules for dogs
- **Hotel Lindenpoort**, a fictional hotel

The chat works at once with no key. A small script takes the AI model's place and runs the same agent networks, consent cards included. The page says plainly that it is a script, not an AI. Visitors can add their own key to use a model instead. We have tested that path only with a scripted model, not yet with a live one.

## Security

- A partner's reply is treated as data. The script takes one quoted sentence from it and nothing else.
- A limit counts only if it is written in that sentence. Plain code does the arithmetic.
- A visitor's key goes only to their own provider. Our endpoint refuses any request that carries one.
- No partner is contacted before the visitor agrees, and the card shows the exact question.

## Shared with the community

- **A no-AI default model:** an OpenAI-style endpoint with a script behind it, so any agentic site can work without a key. It is in `shared/helper` in our repo.
- **`check_sentences`:** any site can send pet policy sentences and get yes, no or unclear for each.
- **`get_pet_rules` and `check_dog`:** open to every caller on all four partner sites.

## Challenges

The hard part was trusting an answer that comes from another site. A limit that is off by one kilo looks just as confident as the right one. So the page refuses a quote with no limit in it, or with two different ones, and no model ever does the arithmetic.

## Accomplishments

The page tests itself in your browser. It tries thousands of trips, applies each suggested fix, then checks that a carrier 0.1 kg heavier or an arrival one day earlier fails. It finds none wrong.

## What we learned

Agents are most useful between websites. Each site only has to state its own rule well, and the value appears when someone can ask all of them at once.

## What's next

More borders, carrier sizes, and a short guide so that a real hotel or airline can publish its pet rule in a few lines.

## Built with

javascript, html, css, neuro-san, agentic-web, vercel

## Links

- https://longdog-trip.vercel.app
- https://github.com/adityapram10-apk/longdog
