// The errand page. It keeps the list of shops, builds the plan and shows it.
import { DIRECTORY } from "./js/directory.js";
import { Planner } from "./js/planner.js";
import { Timetable } from "./js/timetable.js";

/** The page object. The planner form and the assistant's tools call the same methods. */
export class App {
  static page = null;

  constructor() {
    this.shops = new Map(DIRECTORY.map((shop) => [shop.id, shop]));
    // Shops the visitor agreed to contact, on a consent card or by pressing "Plan it".
    this.agreed = new Set();
    this.plan = null;
    this.message = document.querySelector("#plan-message");
    this.ticket = document.querySelector("#ticket");
    this.form = document.querySelector("#errand-form");
  }

  start() {
    const day = document.querySelector("#day");
    day.min = Timetable.isoDate(new Date());
    day.value = App.nextSaturday();
    this.form.addEventListener("submit", (event) => {
      event.preventDefault();
      this.planFromForm();
    });
    document.querySelector("#clear").addEventListener("click", () => this.clear());
    this.draw();
  }

  static nextSaturday() {
    const day = new Date();
    day.setDate(day.getDate() + (((6 - day.getDay()) + 7) % 7 || 7));
    return Timetable.isoDate(day);
  }

  /** Remember that the visitor agreed to contact the shop at this host. */
  agree(host) {
    for (const shop of this.shops.values()) {
      if (new URL(shop.page).host === host) {
        this.agreed.add(shop.id);
      }
    }
  }

  getErrand() {
    return {
      today: Timetable.isoDate(new Date()), timeNow: Timetable.clock(new Date().getHours() * 60 + new Date().getMinutes()), nextDays: Timetable.nextDays(),
      shops: DIRECTORY.map(({ id, name, kind, offers, page }) => ({ id, name, kind, offers, page, visitorAgreedToContact: this.agreed.has(id) })),
      plan: this.plan,
    };
  }

  async planFromForm() {
    const stops = [...this.form.querySelectorAll("select[data-shop]")].filter((select) => select.value).map((select) => ({ shopId: select.dataset.shop, serviceId: select.value }));
    // The button's own note names what it contacts, so pressing it is the visitor's yes.
    for (const stop of stops) {
      this.agreed.add(stop.shopId);
    }
    const value = (id) => document.querySelector(`#${id}`).value;
    await this.makePlan({ date: value("day"), from: value("from"), until: value("until"), ...(value("budget") ? { budgetBs: Number(value("budget")) } : {}), stops });
  }

  /** Read a shop's public timetable: plain data, no code. */
  static async readTimetable(shop) {
    const response = await fetch(new URL("timetable.json", shop.page), { credentials: "omit" });
    if (!response.ok) {
      throw new Error(`answered ${response.status}`);
    }
    return new Timetable(await response.json());
  }

  /**
   * Check every stop against the shops' own timetables and put them in the best order.
   *
   * :param errand: date, from, until, stops with shopId and serviceId, optional budgetBs.
   * :return: {ok: true, plan} or {ok: false, reason} with the plan on show unchanged.
   */
  async makePlan({ date, from = "08:00", until = "19:00", budgetBs, stops }) {
    this.say("Checking the shops' timetables…");
    const refuse = (reason) => {
      this.say(reason, true);
      return { ok: false, reason };
    };
    if (!stops.length) {
      return refuse("Pick at least one thing to do.");
    }
    if (new Set(stops.map((stop) => stop.shopId)).size !== stops.length) {
      return refuse("Plan one service per shop.");
    }
    if (!Timetable.parseDate(date) || date < Timetable.isoDate(new Date())) {
      return refuse("Pick a real day that has not passed.");
    }
    if (![from, until].every((time) => /^([01]\d|2[0-3]):[0-5]\d$/.test(time)) || from >= until) {
      return refuse("Give a start and a finish time, such as 08:00 and 13:00.");
    }
    const waiting = stops.filter((stop) => !this.agreed.has(stop.shopId)).map((stop) => this.shops.get(stop.shopId).name);
    if (waiting.length) {
      return refuse(`The visitor has not agreed to contact ${waiting.join(" and ")} yet. Ask that shop's assistant first.`);
    }
    const found = [];
    for (const { shopId, serviceId } of stops) {
      const shop = this.shops.get(shopId);
      let timetable;
      try {
        timetable = await App.readTimetable(shop);
      } catch {
        return refuse(`${shop.name}'s timetable could not be read, so there is no plan.`);
      }
      const service = timetable.service(serviceId);
      if (!service) {
        return refuse(`${shop.name} has no service "${serviceId}". It has: ${timetable.serviceIds().join(", ")}.`);
      }
      found.push({ shop, timetable, service });
    }
    const priceBs = found.reduce((sum, { service }) => sum + service.price, 0);
    const best = Planner.best(App.offers(found, date), from, until);
    if (!best) {
      const other = App.otherDay(found, date, from, until);
      const full = found.filter((item) => !item.timetable.freeTimes(item.service.id, date).length).map((item) => item.shop.name);
      const why = full.length ? `${full.join(" and ")} has nothing free that day` : `the free times do not fit between ${from} and ${until}`;
      return refuse(`It does not fit on ${Timetable.dayName(date)}: ${why}.${other ? ` ${Timetable.dayName(other)} works.` : " No day in the next two weeks works with those hours."}`);
    }
    this.plan = {
      date, day: Timetable.dayName(date), start: Timetable.clock(best.start), end: Timetable.clock(best.end), walkingMinutes: best.walking,
      totalBs: priceBs, ...(budgetBs === undefined ? {} : { budgetBs, overBudgetBs: Math.max(0, priceBs - budgetBs) }),
      stops: best.stops.map((stop) => ({ shopId: stop.shop.id, shop: stop.shop.name, serviceId: stop.service.id, service: stop.service.name, time: stop.time, minutes: stop.minutes, priceBs: stop.service.price, note: stop.service.note, walkMinutes: stop.walk, waitMinutes: stop.wait, bookingCode: null, bookingPage: App.bookingPage(stop.shop, stop.service.id, date, stop.time) })),
    };
    this.say("");
    this.draw();
    return { ok: true, plan: this.plan };
  }

  static offers(found, date) {
    return found.map(({ shop, timetable, service }) => ({ shop, service, place: timetable.data.place, minutes: service.minutes, freeTimes: timetable.freeTimes(service.id, date) }));
  }

  static otherDay(found, date, from, until) {
    const day = Timetable.parseDate(date);
    for (let ahead = 0; ahead < 14; ahead += 1) {
      day.setDate(day.getDate() + 1);
      const text = Timetable.isoDate(day);
      if (Planner.best(App.offers(found, text), from, until)) {
        return text;
      }
    }
    return null;
  }

  static bookingPage(shop, serviceId, date, time) {
    const url = new URL(shop.page);
    url.search = new URLSearchParams({ service: serviceId, date, time }).toString();
    return url.href;
  }

  /** Write the code a shop gave on its stop. */
  noteBooking({ shopId, code }) {
    const stop = this.plan?.stops.find((item) => item.shopId === shopId);
    if (!stop) {
      return { ok: false, reason: "That shop is not in the plan." };
    }
    if (!/^[A-Z]{3}-[A-Z0-9]{5}$/.test(code)) {
      return { ok: false, reason: "That is not a booking code. Use the code exactly as the shop gave it." };
    }
    stop.bookingCode = code;
    this.draw();
    return { ok: true, plan: this.plan };
  }

  clear() {
    this.plan = null;
    this.say("");
    this.draw();
    return { ok: true, plan: null };
  }

  say(text, isProblem = false) {
    this.message.textContent = text;
    this.message.className = isProblem ? "message problem" : "message";
  }

  static element(tag, text = "", className = "") {
    const element = document.createElement(tag);
    element.textContent = text;
    element.className = className;
    return element;
  }

  draw() {
    document.querySelector("#clear").hidden = !this.plan;
    if (!this.plan) {
      this.ticket.replaceChildren(App.element("p", "Your plan shows up here: which shop first, at what time, and what it all costs.", "empty"));
      return;
    }
    const { plan } = this;
    const list = App.element("ol", "", "stops");
    for (const stop of plan.stops) {
      if (stop.walkMinutes) {
        list.append(App.element("li", `Walk ${stop.walkMinutes} min${stop.waitMinutes ? `, then ${stop.waitMinutes} min to spare` : ""}`, "walk"));
      }
      const item = App.element("li", "", `stop ${stop.shopId}`);
      const what = App.element("div", "", "what");
      what.append(App.element("strong", stop.service), App.element("span", stop.shop), App.element("small", stop.note));
      const right = App.element("div", "", "right");
      right.append(App.element("b", stop.priceBs ? `${stop.priceBs} Bs` : "Free"));
      if (stop.bookingCode) {
        right.append(App.element("span", stop.bookingCode, "code"));
      } else {
        const link = App.element("a", "Book");
        Object.assign(link, { href: stop.bookingPage, target: "_blank", rel: "noopener" });
        link.setAttribute("aria-label", `Book ${stop.service} at ${stop.shop}, on its own page`);
        right.append(link);
      }
      item.append(App.element("time", stop.time), what, right);
      list.append(item);
    }
    const total = App.element("p", "", "total");
    total.append(App.element("span", `Home by ${plan.end}`), App.element("b", `${plan.totalBs} Bs`));
    this.ticket.replaceChildren(App.element("h3", plan.day), this.map(), list, total);
    if (plan.budgetBs !== undefined) {
      this.ticket.append(App.element("p", plan.overBudgetBs ? `That is ${plan.overBudgetBs} Bs over your ${plan.budgetBs} Bs.` : `Within your ${plan.budgetBs} Bs, with ${plan.budgetBs - plan.totalBs} Bs left.`, plan.overBudgetBs ? "message problem" : "message"));
    }
  }

  /** The town as a small street grid, with the walk drawn from shop to shop. */
  map() {
    const make = (tag, attributes, text = "") => {
      const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
      for (const [name, value] of Object.entries(attributes)) {
        node.setAttribute(name, value);
      }
      node.textContent = text;
      return node;
    };
    const size = 44;
    const point = ([x, y]) => [x * size, y * size - 40];
    const svg = make("svg", { viewBox: "0 0 440 330", class: "town", role: "img", "aria-label": `Map: ${this.plan.stops.map((stop) => stop.shop).join(", then ")}` });
    svg.append(make("rect", { width: 440, height: 330, fill: "#dfe8e4" }));
    for (let column = 0; column < 10; column += 1) {
      for (let row = 0; row < 8; row += 1) {
        svg.append(make("rect", { x: column * size + 5, y: row * size - 35, width: size - 10, height: size - 10, rx: 3, fill: (column * 7 + row * 5) % 11 === 0 ? "#b9d8c4" : "#f7faf9" }));
      }
    }
    const spots = this.plan.stops.map((stop) => ({ stop, at: point(this.shops.get(stop.shopId).place), color: this.shops.get(stop.shopId).color }));
    if (spots.length > 1) {
      const path = spots.map(({ at }, index) => (index ? `H${at[0]}V${at[1]}` : `M${at[0]} ${at[1]}`)).join("");
      svg.append(make("path", { d: path, fill: "none", stroke: "#0c5c4c", "stroke-width": 6, "stroke-linejoin": "round" }));
    }
    for (const [index, { at, color }] of spots.entries()) {
      svg.append(make("circle", { cx: at[0], cy: at[1], r: 17, fill: color, stroke: "#fff", "stroke-width": 3 }));
      svg.append(make("text", { x: at[0], y: at[1] + 6, "text-anchor": "middle", fill: "#fff", "font-size": 17, "font-weight": 700, "font-family": "Bricolage, sans-serif" }, String(index + 1)));
    }
    return svg;
  }
}

App.page = new App();
App.page.start();
