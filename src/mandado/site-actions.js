// The errand page's operations, offered to the assistant as website_* tools.
import { DIRECTORY } from "./js/directory.js";
import { App } from "./mandado.js";

const shopId = { type: "string", enum: DIRECTORY.map((shop) => shop.id), description: "Shop id from website_get_errand." };
const clock = (description) => ({ type: "string", minLength: 5, maxLength: 5, description });

export function registerActions(actions) {
  actions.register({
    name: "get_errand",
    description: "Read today's date, the shops on Mandado with what each offers, which shops the visitor agreed to contact, and the plan on the page with its booking codes. Changes nothing. Call it first in every turn.",
    effect: "read",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    execute: () => App.page.getErrand(),
  });
  actions.register({
    name: "plan_errand",
    description: "Call it when the visitor wants a plan or changes one, after each shop's assistant gave the id of its service. The page reads the shops' own timetables and finds the shortest order that fits: never work out times or totals yourself. Returns the plan, or ok false with the reason and a day that works. Replaces the plan on the page and books nothing.",
    effect: "write",
    inputSchema: {
      type: "object", additionalProperties: false, required: ["date", "stops"],
      properties: {
        date: { type: "string", format: "date", description: "The day, as 2027-01-09." },
        from: clock("Earliest start the visitor gave, such as 09:00. Leave out if none."),
        until: clock("Latest finish the visitor gave, such as 13:00. Leave out if none."),
        budgetBs: { type: "integer", minimum: 0, description: "The visitor's budget in Bs. Leave out if none." },
        stops: { type: "array", minItems: 1, maxItems: DIRECTORY.length, items: { type: "object", additionalProperties: false, required: ["shopId", "serviceId"], properties: { shopId, serviceId: { type: "string", maxLength: 30, description: "The service id the shop's assistant gave." } } } },
      },
    },
    execute: (args) => App.page.makePlan(args),
  });
  actions.register({
    name: "note_booking",
    description: "Call it only after a shop's assistant returned a booking code. Writes that code on the shop's stop in the plan. It does not book.",
    effect: "write",
    inputSchema: { type: "object", additionalProperties: false, required: ["shopId", "code"], properties: { shopId, code: { type: "string", minLength: 9, maxLength: 9, description: "The code exactly as the shop gave it." } } },
    execute: (args) => App.page.noteBooking(args),
  });
}
