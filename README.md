# Mandado

In Bolivia a *mandado* is an errand. Mandado turns "vaccine for my dog, oil change for my
bike and a copy of my house key, Saturday morning, 200 Bs" into one plan, by asking each
small shop's own assistant on its own website.

Live: https://mandado-errands.vercel.app/

There are four separate sites:

| Site | Network | What it does |
| --- | --- | --- |
| Mandado | `mandado_errands` | Plans the errand and gets it booked. Two agents: one talks and plans, the other only books. |
| Patitas del Sur | `patitas_vet` | A vet clinic |
| Moto Taller Kantuta | `kantuta_moto` | A motorbike workshop |
| Ferretería Dos Clavos | `dosclavos_hardware` | A hardware shop |

The shops are made up. No booking is stored and no money moves.

## What happens in one errand

1. The visitor writes what they need. Mandado's assistant asks each shop's network which of
   its services fits. Before each contact, a card shows the shop and the question.
2. The shop's agents run in the visitor's browser and read the shop's real services and free
   times through the shop's action bridge.
3. Mandado's page, not the model, works out the plan. It reads each shop's public
   `timetable.json`, tries every order, adds the walking time and picks the shortest outing
   that fits the visitor's hours. When no order fits, it says why and names a day that works.
   It refuses to plan with a shop the visitor has not agreed to contact.
4. To book, each shop opens its own window. The visitor types their name and phone there.
   Mandado, its agents and the AI provider only get the booking code.

Without an AI key, the form on the page makes the same plan with the same code.

## Run it

You need Node.js 22 or newer, `npm i --no-save @sentry/browser esbuild`, and the challenge
repository next to this folder:

```shell
git clone https://github.com/cognizant-ai-labs/agentic-web ../agentic-web
node build.mjs
node serve.mjs
```

Open http://127.0.0.1:8080/. To use the assistant, open **AI model settings** and add your
own key. Set `AGENTIFY_SKILL` if the kit is in another folder.

Tests: `node --test tests/*.test.mjs` after a build. One test compares the planner with
a slow search that tries everything, for all 64 mixes of services and two time windows.

## See what the agents do

`src/tracing/` sends agent traces to Sentry: every agent, model call, tool, shop visit, token
count and the time spent waiting for the visitor. It follows the runtime's own events, so the
runtime does not change. It is off for visitors: it starts only with `?trace=on` in the address
and a build made with `SENTRY_DSN` set. Names, times, sizes and token counts are sent. What
the visitor writes, the agents' answers and the tools' results are not, and a test checks it.

## Publish it

Write an `origins.json` with the four public addresses, run `node build.mjs origins.json`,
and publish each folder in `dist/` at its address. Each has a `vercel.json` with the CORS
headers that other agent sites need.

## Where things are

- `src/shops/shops.mjs`: the shops' services, hours and booked times.
- `src/networks.mjs`: the agents, written out as HOCON.
- `src/shared/js/timetable.js`: which times are free. The shops and the planner share it.
- `src/mandado/js/planner.js`: the order of the stops.
- `src/shared/bridge/`: what a shop shares with other sites, and its booking window.

The browser runtime, the assistant styles and `site.js` come from the challenge's
`agentify-website` kit (Apache 2.0). The fonts are Bricolage Grotesque and Instrument Sans
(SIL Open Font License).

## Author and licence

By Jhonn Wilder Llanos Rojas, a computer science student in Sucre, Bolivia, for the Open
Agentic Web Challenge. The code was written with the help of an AI coding assistant (Claude).
Apache 2.0, see `LICENSE`.
