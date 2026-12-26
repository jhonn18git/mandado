import test from "node:test";
import assert from "node:assert/strict";
import { TraceBus } from "../dist/mandado/runtime/trace.js";
import { SpanMirror } from "../src/tracing/spans.js";

/** Records what the mirror would send. */
class FakeSentry {
  spans = [];
  startInactiveSpan(options) {
    const span = { ...options, attributes: { ...options.attributes }, setAttribute(k, v) { this.attributes[k] = v; }, setAttributes(all) { Object.assign(this.attributes, all); }, setStatus(s) { this.status = s; }, end(t) { this.endTime = t; } };
    this.spans.push(span);
    return span;
  }
}

function turn() {
  const bus = new TraceBus(), sentry = new FakeSentry();
  new SpanMirror(sentry, bus);
  const run = bus.start("run", { input: "SECRET vaccine for my dog Toby" });
  const agent = bus.start("agent", { parent: run, agent: "mandado_assistant", network: "mandado_errands" });
  const call = bus.start("model_call", { parent: agent, model: "openrouter/free", routerHost: "openrouter.ai", toolNames: ["a", "b"] });
  bus.update(call, { streamChunk: "SECRET answer" });
  bus.end(call, { respModel: "x/y:free", finishReason: "tool_calls", toolCalls: ["https://shop.example/patitas_vet"], usage: { prompt_tokens: 100, completion_tokens: 20, total_tokens: 120, prompt_tokens_details: { cached_tokens: 40 } } });
  const tool = bus.start("tool", { parent: agent, tool: "https://shop.example/patitas_vet", toolKind: "partner", args: { request: "SECRET request" } });
  const remote = bus.start("remote_call", { parent: tool, peerOrigin: "shop.example", brand: "Patitas", requestPayload: { t: "SECRET" } });
  bus.fail(remote, new Error("The agents did not finish within the 90 seconds each message gets."));
  bus.end(tool, { status: "error", error: "SECRET 90 seconds", resultPreview: "SECRET result" });
  bus.end(agent, { answerChars: 5 });
  bus.end(run, { answerPreview: "SECRET" });
  return sentry.spans;
}

test("spans keep the runtime's own parents, order and names", () => {
  const spans = turn();
  assert.deepEqual(spans.map((s) => s.op), ["gen_ai.invoke_agent", "gen_ai.invoke_agent", "gen_ai.chat", "gen_ai.execute_tool", "gen_ai.handoff"]);
  assert.deepEqual(spans.map((s) => spans.indexOf(s.parentSpan)), [-1, 0, 1, 1, 3]);
  assert.equal(spans[3].name, "execute_tool patitas_vet");
  for (const s of spans) assert.ok(s.endTime >= s.startTime);
});

test("tokens and the real model are on the model call", () => {
  const a = turn()[2].attributes;
  assert.equal(a["gen_ai.usage.input_tokens"], 100);
  assert.equal(a["gen_ai.usage.cache_read.input_tokens"], 40);
  assert.equal(a["gen_ai.usage.output_tokens"], 20);
  assert.equal(a["gen_ai.response.model"], "x/y:free");
  assert.ok(a["gen_ai.response.time_to_first_chunk"] >= 0);
});

test("a failure has a short code, not its text", () => {
  const spans = turn();
  assert.equal(spans[4].attributes["error.type"], "deadline_90s");
  assert.equal(spans[3].status.code, 2);
});

test("nothing the visitor or the agents wrote is sent", () => {
  assert.doesNotMatch(JSON.stringify(turn(), (k, v) => (k === "parentSpan" ? undefined : v)), /SECRET|Toby/);
});
