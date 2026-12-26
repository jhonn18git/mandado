// Turns the browser runtime's own events into Sentry spans. The runtime reports every
// agent, model call, tool and shop visit on one event bus, so nothing inside it changes.

const KINDS = {
  run: (e) => ({ op: "gen_ai.invoke_agent", name: "invoke_agent Mandado", attributes: { "gen_ai.operation.name": "invoke_agent", "gen_ai.agent.name": "Mandado" } }),
  agent: (e) => ({ op: "gen_ai.invoke_agent", name: `invoke_agent ${e.agent}`, attributes: { "gen_ai.operation.name": "invoke_agent", "gen_ai.agent.name": e.agent, "gen_ai.pipeline.name": e.network } }),
  model_call: (e) => ({ op: "gen_ai.chat", name: `chat ${e.model}`, attributes: { "gen_ai.operation.name": "chat", "gen_ai.request.model": e.model, "gen_ai.provider.name": e.routerHost, "gen_ai.response.streaming": true, "mandado.tools_offered": e.toolNames?.length ?? 0 } }),
  tool: (e) => ({ op: "gen_ai.execute_tool", name: `execute_tool ${toolName(e.tool)}`, attributes: { "gen_ai.operation.name": "execute_tool", "gen_ai.tool.name": toolName(e.tool), "mandado.tool_kind": e.toolKind } }),
  remote_fetch: (e) => ({ op: "http.client", name: `load agents of ${e.peerOrigin ?? "a shop"}`, attributes: { "mandado.shop": e.peerOrigin } }),
  remote_call: (e) => ({ op: "gen_ai.handoff", name: `handoff to ${e.brand ?? e.network}`, attributes: { "gen_ai.operation.name": "handoff", "mandado.shop": e.peerOrigin } }),
  compile: () => ({ op: "function", name: "compile network", attributes: {} }),
};

/** A partner tool is named by its address. Its last part is the network's own name. */
export const toolName = (tool) => String(tool ?? "unknown").split("/").pop();

/** What a finished model call reports about itself. */
export function answered(e) {
  const usage = e.usage ?? {};
  const cached = usage.prompt_tokens_details?.cached_tokens, thought = usage.completion_tokens_details?.reasoning_tokens;
  return Object.fromEntries(Object.entries({
    "gen_ai.response.model": e.respModel || undefined,
    "gen_ai.response.finish_reasons": e.finishReason ? JSON.stringify([e.finishReason]) : undefined,
    "gen_ai.usage.input_tokens": usage.prompt_tokens,
    "gen_ai.usage.cache_read.input_tokens": cached,
    "gen_ai.usage.output_tokens": usage.completion_tokens,
    "gen_ai.usage.reasoning.output_tokens": thought,
    "gen_ai.usage.total_tokens": usage.total_tokens,
    "mandado.tools_called": e.toolCalls?.length ? e.toolCalls.map(toolName).join(", ") : undefined,
  }).filter(([, value]) => value !== undefined && value !== null));
}

/** A short code for an error, so equal failures group together. */
export function errorType(e) {
  const text = String(e.error ?? "");
  if (/90 seconds/.test(text)) return "deadline_90s";
  if (e.httpStatus) return `http_${e.httpStatus}`;
  if (/steps on tool calls/.test(text)) return "no_answer_after_max_steps";
  if (/unknown tool/.test(text)) return "unknown_tool";
  if (/declined/i.test(text)) return "visitor_declined";
  return "tool_error";
}

/**
 * Follow the runtime's trace and mirror it with Sentry.
 *
 * What the visitor writes, what the agents answer and what the tools return never leave
 * the page: only names, times, sizes and token counts are sent.
 */
export class SpanMirror {
  constructor(sentry, trace) {
    this.sentry = sentry;
    this.open = new Map();
    this.firstText = new Map();
    trace.addEventListener("event", (event) => this.on(event.detail));
  }

  on(e) {
    if (e.phase === "start") this.begin(e);
    else if (e.phase === "update" && e.kind === "model_call" && !this.firstText.has(e.id)) this.firstText.set(e.id, e.wall);
    else if (e.phase === "end") this.finish(e);
  }

  begin(e) {
    const shape = KINDS[e.kind]?.(e);
    if (!shape) return;
    const span = this.sentry.startInactiveSpan({ ...shape, startTime: e.wall / 1000, parentSpan: this.open.get(e.parent)?.span, forceTransaction: !e.parent });
    this.open.set(e.id, { span, began: e.wall, kind: e.kind });
  }

  finish(e) {
    const entry = this.open.get(e.id);
    if (!entry) return;
    this.open.delete(e.id);
    const { span, began } = entry;
    if (e.kind === "model_call") {
      span.setAttributes(answered(e));
      if (this.firstText.has(e.id)) span.setAttribute("gen_ai.response.time_to_first_chunk", (this.firstText.get(e.id) - began) / 1000);
      this.firstText.delete(e.id);
    }
    if (e.kind === "tool") span.setAttribute("mandado.result_chars", String(e.resultPreview ?? "").length);
    if (e.status === "error") {
      span.setStatus({ code: 2, message: errorType(e) });
      span.setAttribute("error.type", errorType(e));
    }
    span.end(e.wall / 1000);
  }

  /** Time the visitor spends reading a card. It is not the agents' time. */
  async waiting(name, answer) {
    const parentSpan = [...this.open.values()].reverse().find((entry) => entry.kind === "agent")?.span;
    const span = this.sentry.startInactiveSpan({ op: "ui.wait", name, parentSpan });
    try {
      const decision = await answer;
      span.setAttribute("mandado.decision", String(decision));
      return decision;
    } finally {
      span.end();
    }
  }
}
