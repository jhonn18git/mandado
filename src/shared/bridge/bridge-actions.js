// What this shop shares with other agent sites. The reads show only what the public page
// shows, so any site may call them. Booking is open only to the errand site, and it opens
// this shop's own window, where the visitor types their details.
import { SHOP } from "../js/shop-data.js";
import { ShopSchemas } from "../js/shop-schemas.js";
import { Timetable } from "../js/timetable.js";
import { BookingWindow } from "./booking-window.js";

export function registerActions(actions) {
  const timetable = new Timetable(SHOP);
  const shared = { availability: "bridge", callerOrigins: ["*"] };
  actions.register({
    ...ShopSchemas.services(), ...shared,
    execute: () => ({ shop: SHOP.name, kind: SHOP.kind, street: SHOP.street, page: SHOP.page, today: Timetable.isoDate(new Date()), currency: "Bs (bolivianos)", services: SHOP.services, hours: SHOP.hours, notOffered: SHOP.cannot }),
  });
  actions.register({
    ...ShopSchemas.times(), ...shared,
    execute: ({ serviceId, date }) => {
      if (!Timetable.parseDate(date)) {
        return { ok: false, reason: "Give a real date, such as 2027-01-09." };
      }
      const service = timetable.service(serviceId);
      return { ok: true, service: service.name, date, day: Timetable.dayName(date), minutes: service.minutes, priceBs: service.price, closed: !timetable.hours(date).length, freeTimes: timetable.freeTimes(serviceId, date) };
    },
  });
  actions.register(BookingWindow.definition(timetable));
}
