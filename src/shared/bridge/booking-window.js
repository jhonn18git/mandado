// A booking asked for by another site's assistant. It runs in a window on this shop's own
// address: the visitor sees what they are booking, types their name and phone here, and
// confirms or cancels. The assistant gets back only the code and the visit.
import { SHOP } from "../js/shop-data.js";
import { ShopSchemas } from "../js/shop-schemas.js";
import { Timetable } from "../js/timetable.js";

export class BookingWindow {
  static definition(timetable) {
    return {
      name: "reserve_visit",
      description: `Book one visit at ${SHOP.name} for a visitor who is on another site. Call website_find_times first and use a time from it. A window opens on ${SHOP.name}'s own address, where the visitor types their name and phone and confirms, so never ask for those. Returns the booking code, or ok false with the reason.`,
      effect: "irreversible",
      availability: "bridge",
      callerOrigins: SHOP.bookingCallers,
      confirmsInWindow: true,
      inputSchema: ShopSchemas.visit(),
      execute: (request, context) => {
        const reason = timetable.problem(request);
        return reason ? { ok: false, reason } : new Promise((resolve) => new BookingWindow(timetable, request, context, resolve).show());
      },
    };
  }

  constructor(timetable, request, context, resolve) {
    this.timetable = timetable;
    this.request = request;
    this.service = timetable.service(request.serviceId);
    this.caller = URL.canParse(context?.callerOrigin) ? new URL(context.callerOrigin).host : "another site";
    this.resolve = resolve;
    this.done = false;
  }

  static element(tag, text = "", className = "") {
    const element = document.createElement(tag);
    element.textContent = text;
    element.className = className;
    return element;
  }

  show() {
    document.title = `Book at ${SHOP.name}`;
    const sheet = document.createElement("link");
    sheet.rel = "stylesheet";
    sheet.href = new URL("../styles.css", import.meta.url).href;
    document.head.append(sheet);
    document.documentElement.style.setProperty("--brand", SHOP.color);
    this.box = BookingWindow.element("main", "", "window");
    const facts = BookingWindow.element("dl", "", "facts");
    for (const [label, value] of [["Visit", this.service.name], ["Day", Timetable.dayName(this.request.date)], ["Time", `${this.request.time}, ${this.service.minutes} minutes`], ["Price", `${this.service.price} Bs, paid at the shop`], ["Where", SHOP.street]]) {
      facts.append(BookingWindow.element("dt", label), BookingWindow.element("dd", value));
    }
    this.form = BookingWindow.element("form", "", "booking");
    this.form.noValidate = true;
    this.error = BookingWindow.element("p", "", "message problem");
    this.error.setAttribute("role", "alert");
    const confirm = BookingWindow.element("button", "Book this visit");
    const cancel = BookingWindow.element("button", "Don't book", "plain");
    cancel.type = "button";
    cancel.addEventListener("click", () => this.finish("Not booked", "Nothing was booked. You can go back to the chat.", { ok: false, reason: "The visitor chose not to book. Nothing was booked." }));
    this.form.append(this.field("name", "Your name", "name", "text"), this.field("phone", "Phone", "tel", "tel"), this.error, confirm, cancel);
    this.form.addEventListener("submit", (event) => {
      event.preventDefault();
      this.book();
    });
    this.box.append(BookingWindow.element("p", SHOP.name, "brand"), BookingWindow.element("h1", "Book this visit?"), facts, BookingWindow.element("p", `The assistant on ${this.caller} asked for this. It gets the booking code, not your name or phone.`), this.form);
    document.body.append(this.box);
    this.form.elements.name.focus();
  }

  field(name, label, autocomplete, type) {
    const wrap = BookingWindow.element("label", label);
    const input = document.createElement("input");
    Object.assign(input, { name, type, autocomplete, maxLength: 60 });
    wrap.append(input);
    return wrap;
  }

  book() {
    const name = this.form.elements.name.value.trim();
    const phone = this.form.elements.phone.value.trim();
    const reason = this.timetable.problem(this.request) || (name.length < 2 ? "Type your name." : "") || (/^[+\d][\d\s-]{6,}$/.test(phone) ? "" : "Type a phone number with at least 7 digits.");
    if (reason) {
      this.error.textContent = reason;
      return;
    }
    const code = Timetable.code(SHOP.prefix);
    this.finish("Booked", `Your code is ${code}. You can go back to the chat.`, { ok: true, code, shop: SHOP.name, service: this.service.name, date: this.request.date, time: this.request.time, priceBs: this.service.price });
  }

  finish(title, text, result) {
    if (this.done) {
      return;
    }
    this.done = true;
    this.box.replaceChildren(BookingWindow.element("p", SHOP.name, "brand"), BookingWindow.element("h1", title), BookingWindow.element("p", text));
    this.resolve(result);
  }
}
