// The words and inputs of the shop's actions, shared by the page and the bridge, so an
// agent sees the same tools in both places.
import { SHOP } from "./shop-data.js";

export class ShopSchemas {
  static serviceId() {
    return { type: "string", enum: SHOP.services.map((service) => service.id), description: "Service id from website_get_services." };
  }

  static date() {
    return { type: "string", format: "date", description: "The day, as 2027-01-09." };
  }

  static visit() {
    return {
      type: "object", additionalProperties: false, required: ["serviceId", "date", "time"],
      properties: { serviceId: ShopSchemas.serviceId(), date: ShopSchemas.date(), time: { type: "string", minLength: 5, maxLength: 5, description: "Start time from website_find_times, such as 10:15." } },
    };
  }

  static services() {
    return {
      name: "get_services",
      description: `Read what ${SHOP.name} does: services with ids, minutes and prices, opening hours, today's date, the address and the page's link. Changes nothing. Call it first, before answering or using another tool.`,
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
    };
  }

  static times() {
    return {
      name: "find_times",
      description: "Read the free start times for one service on one day, with its price and length. Changes nothing. Call website_get_services first for the ids and today's date.",
      effect: "read",
      inputSchema: { type: "object", additionalProperties: false, required: ["serviceId", "date"], properties: { serviceId: ShopSchemas.serviceId(), date: ShopSchemas.date() } },
    };
  }
}
