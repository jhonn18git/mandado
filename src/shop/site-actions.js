// The page's operations, offered to the assistant as website_* tools.
import { SHOP } from "./js/shop-data.js";
import { App } from "./shop.js";
import { ShopSchemas } from "./js/shop-schemas.js";

export function registerActions(actions) {
  actions.register({ ...ShopSchemas.services(), execute: () => App.page.getServices() });
  actions.register({ ...ShopSchemas.times(), execute: (args) => App.page.findTimes(args) });
  actions.register({
    name: "fill_booking_form",
    description: `Call it only when the visitor asks to book here, on ${SHOP.name}'s own page. Fills the visible form with a service, date and time from website_find_times. Books nothing: the visitor adds their name and phone and presses the button, so never ask for those. Returns ok false with a reason when the time is not free.`,
    effect: "write",
    inputSchema: ShopSchemas.visit(),
    execute: (args) => App.page.fill(args),
  });
}
