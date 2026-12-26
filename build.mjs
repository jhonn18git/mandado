// Builds the four sites into dist/. Usage: node build.mjs [origins.json]
// origins.json maps each site id to its public https address, ending in "/".
import { execFileSync } from "node:child_process";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import esbuild from "esbuild";
import { FRONT, SHOPS } from "./src/shops/shops.mjs";
import { frontNetwork, frontQueries, queriesFor, shopNetwork } from "./src/networks.mjs";

const SKILL = process.env.AGENTIFY_SKILL ?? "../agentic-web/skills/agentify-website";
const origins = process.argv[2] ? JSON.parse(await readFile(process.argv[2], "utf8")) : {};
const at = (site) => origins[site.id] ?? `http://${site.host}:${site.port}/`;
const front = { ...FRONT, page: at(FRONT) };
const shops = SHOPS.map((shop) => ({ ...shop, page: at(shop) }));
const template = async (name, values) => (await readFile(`src/${name}`, "utf8")).replace(/\{\{(\w+)\}\}/g, (_, key) => {
  if (!(key in values)) throw new Error(`${name}: no value for ${key}`);
  return values[key];
});

function manifest(site, { brand, description, queries, primary, tools, peers }) {
  const wellKnown = { network: site.network, front_man: site.front };
  return {
    brand, networks: [{ name: site.network, front_man: site.front, hocon: `./${site.network}.network.json`, description, tags: ["agentified-website"], sample_queries: queries }],
    llm_router: { base_url: "https://api.otari.ai/api/v1", mock: false, byok_router: "https://api.otari.ai/api/v1" },
    allowed_peers: peers, peer_policy: { mode: "closed", deny_origins: [], note: peers.length ? "Calls the shops in allowed_peers after the visitor agrees." : "Local agents and page-local actions only." },
    agent_mcp: { protocol: "nsdeploy-agent-mcp/v1", ...wellKnown, available: false, reason: "This is a static bundle; a public MCP facade requires an application host." },
    theme: { primary },
    linking: { protocol: "nsdeploy-link/v1", exports: [{ ...wellKnown, aliases: [site.network, site.front], url: site.network }], imports: [], link_updates: { mode: "browser-local" } },
    deployment: { mode: "static", self_contained_runtime: true, browser_mock: false, direct_byok: true, direct_mcp_requires_cors: true, public_mcp_facade: false },
    actions: { version: 1, module: "./site-actions.js", bridge: "./bridge/action-bridge.html", agentTools: tools },
  };
}

// What a shop's hidden bridge page needs. Named in a Link header, they load side by side.
// Without it the browser finds them one import at a time, which took 4 to 7 seconds.
const BRIDGE = ["runtime/action-bridge.js", "runtime/action-transport.js", "runtime/actions.js", "runtime/form-actions.js", "runtime/discovered-actions.js", "runtime/web-crypto.js", "runtime/trusted-types.js", "bridge/bridge-actions.js", "bridge/booking-window.js", "js/shop-data.js", "js/shop-schemas.js", "js/timetable.js"];

function headers(site) {
  const quick = { source: "/(runtime|js|bridge|fonts)/(.*)", headers: [{ key: "Cache-Control", value: "public, max-age=600, stale-while-revalidate=86400" }] };
  const preload = { source: "/bridge/action-bridge.html", headers: [{ key: "Link", value: BRIDGE.map((path) => `</${path}>; rel=modulepreload`).join(", ") }] };
  const open = ["/agent-manifest.json", `/${site.network}.network.json`, "/links.json", "/agent-mcp.json", "/timetable.json", "/.well-known/(.*)"];
  return { headers: [quick, ...(site.services ? [preload] : []), ...open.map((source) => ({ source, headers: [{ key: "Access-Control-Allow-Origin", value: "*" }] })), { source: "/runtime/sandbox-worker.js", headers: [{ key: "Content-Security-Policy", value: "default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'" }] }] };
}

async function common(site, out, network, data) {
  await cp(`${SKILL}/runtime`, `${out}/runtime`, { recursive: true });
  await mkdir(`${out}/js`, { recursive: true });
  await mkdir(`${out}/fonts`, { recursive: true });
  await cp("src/fonts", `${out}/fonts`, { recursive: true });
  await cp("src/shared/js/timetable.js", `${out}/js/timetable.js`);
  await writeFile(`${out}/${site.network}.hocon`, network);
  await writeFile(`${out}/agent-manifest.json`, `${JSON.stringify(data, null, 2)}\n`);
  await writeFile(`${out}/links.json`, `${JSON.stringify({ version: 1, networks: { [site.network]: {} } }, null, 2)}\n`);
  await writeFile(`${out}/vercel.json`, `${JSON.stringify(headers(site), null, 2)}\n`);
  const assistant = await readFile(`${SKILL}/templates/assistant.css`, "utf8");
  await writeFile(`${out}/styles.css`, `${await readFile("src/base.css", "utf8")}\n${assistant}\n${await readFile("src/chat.css", "utf8")}`);
}

/** The kit's site.js, with this site's greeting and page script. */
async function mountScript(greeting, page) {
  const text = await readFile(`${SKILL}/templates/site.js`, "utf8");
  const dialogs = /static DIALOGS = \{[\s\S]*?\n {2}\};/;
  if (!dialogs.test(text)) throw new Error("The kit's site.js changed.");
  return text
    .replace(/\/\/ TODO: import the class[\s\S]*?import \{ App \} from "\.\/script\.js";/, page ? `import { App } from "./${page}";` : "// Every change on this page can be undone, so it needs no dialog of its own.")
    .replace(/static GREETING = .*;/, `static GREETING = ${JSON.stringify(greeting)};`)
    .replace(dialogs, "static DIALOGS = {};")
    .replace(/ {4}\/\/ TODO: return details[\s\S]*?(?= {4}return \{\};)/, "")
    .replace("AssistantMount.engine = booted.engine;", page ? 'AssistantMount.engine = booted.engine;\n      // Tracing is off unless the address asks for it with ?trace=on.\n      if (/[?&]trace=on\\b/.test(location.search)) {\n        const { startTracing } = await import("./tracing.js");\n        AssistantMount.mirror = startTracing(booted.engine);\n      }' : "AssistantMount.engine = booted.engine;")
    .replace("const answer = AssistantMount.defaultConsent(info);", page ? "const card = AssistantMount.defaultConsent(info);\n    const answer = AssistantMount.mirror ? AssistantMount.mirror.waiting(`wait for the visitor: ${info.peerLabel}`, card) : card;" : "const answer = AssistantMount.defaultConsent(info);")
    .replace("const decision = await answer;", page ? 'const decision = await answer;\n    // The planner may now read this shop\'s public timetable too.\n    if (decision === "allow" || decision === "always") {\n      App.page.agree(info.peerOrigin);\n    }' : "const decision = await answer;");
}

const build = (site) => {
  const args = [`${SKILL}/scripts/build_network.mjs`, `dist/${site.id}/${site.network}.hocon`, "--manifest", `dist/${site.id}/agent-manifest.json`];
  process.stdout.write(`\n== ${site.id}\n${execFileSync("node", args, { encoding: "utf8" })}`);
};

await rm("dist", { recursive: true, force: true });
for (const shop of shops) {
  const out = `dist/${shop.id}`;
  await mkdir(`${out}/bridge`, { recursive: true });
  const queries = queriesFor(shop);
  await common(shop, out, shopNetwork(shop), manifest(shop, { brand: `${shop.name} Assistant`, description: `Answers questions about ${shop.name} and finds a free time for a visit.`, queries, primary: shop.color, peers: [], tools: ["get_services", "find_times", "fill_booking_form", "reserve_visit"] }));
  const { port, host, network, front: agentName, ask, line, offers, tint, ...data } = shop;
  data.bookingCallers = [new URL(front.page).origin];
  await writeFile(`${out}/js/shop-data.js`, `// Written by build.mjs. A made-up shop.\nexport const SHOP = ${JSON.stringify(data, null, 2)};\n`);
  const { id, name, kind, street, page, place, services, hours, busy } = shop;
  await writeFile(`${out}/timetable.json`, `${JSON.stringify({ id, name, kind, street, page, place, currency: "Bs", services, hours, busy }, null, 2)}\n`);
  await cp("src/shop/js/shop-schemas.js", `${out}/js/shop-schemas.js`);
  await cp("src/shop/shop.js", `${out}/shop.js`);
  await cp("src/shop/site-actions.js", `${out}/site-actions.js`);
  await cp("src/shared/bridge", `${out}/bridge`, { recursive: true });
  const dayNames = { mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday" };
  await writeFile(`${out}/index.html`, await template("shop/index.html", {
    ...shop, frontPage: front.page, lowerOffers: shop.offers,
    rows: services.map((s) => `<li><div><strong>${s.name}</strong><span>${s.note}</span></div><span class="minutes">${s.minutes} min</span><b>${s.price ? `${s.price} Bs` : "Free"}</b></li>`).join("\n        "),
    options: services.map((s) => `<option value="${s.id}">${s.name}</option>`).join(""),
    times: Object.entries(hours).map(([day, blocks]) => `<li><span>${dayNames[day]}</span><span>${blocks.map(([a, b]) => `${a} to ${b}`).join(", ")}</span></li>`).join("\n        "),
  }));
  await writeFile(`${out}/site.js`, await mountScript(`Hello. I can tell you what ${shop.name} does and what it costs, find a free time, and fill in the booking form for you.`, null));
  build(shop);
}

const out = "dist/mandado";
await mkdir(`${out}/bridge`, { recursive: true });
await common(front, out, frontNetwork(front, shops), manifest(front, { brand: "Mandado Assistant", description: "Tell me what you need to get done and when. I ask the shops and make one plan.", queries: frontQueries, primary: "#0c5c4c", peers: shops.map((shop) => new URL(shop.page).origin), tools: ["get_errand", "plan_errand", "note_booking"] }));
await writeFile(`${out}/js/directory.js`, `// Written by build.mjs: the shops on Mandado.\nexport const DIRECTORY = ${JSON.stringify(shops.map(({ id, name, kind, offers, page, place, color }) => ({ id, name, kind, offers, page, place, color })), null, 2)};\n`);
await cp("src/mandado/js/planner.js", `${out}/js/planner.js`);
await cp("src/mandado/mandado.js", `${out}/mandado.js`);
await cp("src/mandado/site-actions.js", `${out}/site-actions.js`);
await writeFile(`${out}/index.html`, await template("mandado/index.html", {
  hosts: shops.map((shop) => new URL(shop.page).host).join(", "),
  picks: shops.map((shop) => `<label class="pick ${shop.id}"><span>${shop.kind}</span><select data-shop="${shop.id}"><option value="">Nothing</option>${shop.services.map((s, i) => `<option value="${s.id}"${i === 0 ? " selected" : ""}>${s.name}, ${s.price ? `${s.price} Bs` : "free"}</option>`).join("")}</select></label>`).join("\n          "),
  shops: shops.map((shop) => `<li class="${shop.id}"><a href="${shop.page}">${shop.name}</a><p>${shop.offers[0].toUpperCase()}${shop.offers.slice(1)}.</p></li>`).join("\n        "),
}));
await writeFile(`${out}/site.js`, await mountScript("Hello. Tell me what you need to get done, which day, and your budget if you have one. I ask the shops and put it in order.", "mandado.js"));
build(front);

// Agent tracing needs a Sentry DSN. Without one, ?trace=on does nothing.
const start = (await readFile("src/tracing/start.js", "utf8")).replace("__SENTRY_DSN__", process.env.SENTRY_DSN ?? "").replace("__RELEASE__", process.env.RELEASE ?? "local");
await esbuild.build({ stdin: { contents: start, resolveDir: "src/tracing", sourcefile: "start.js" }, bundle: true, minify: true, format: "esm", target: "es2022", outfile: `${out}/tracing.js`, legalComments: "eof" });
