// Agent tracing with Sentry. It runs only when the address ends in "?trace=on", so a
// normal visitor sends nothing. tracing.js is built from this file by build.mjs.
import { flush, init, setConversationId, startInactiveSpan } from "@sentry/browser";
import { SpanMirror } from "./spans.js";

const DSN = "__SENTRY_DSN__";

export function startTracing(engine) {
  if (new URLSearchParams(location.search).get("trace") !== "on") return null;
  init({
    dsn: DSN,
    release: "__RELEASE__",
    environment: "demo",
    tracesSampleRate: 1,
    sendDefaultPii: false,
    integrations: (defaults) => defaults.filter((one) => one.name !== "Breadcrumbs"),
  });
  setConversationId(crypto.randomUUID());
  const mirror = new SpanMirror({ startInactiveSpan }, engine.trace);
  addEventListener("visibilitychange", () => flush(2000));
  return mirror;
}
