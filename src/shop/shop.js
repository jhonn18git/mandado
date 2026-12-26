// The shop's page: its services, the free times and the booking form.
import { SHOP } from "./js/shop-data.js";
import { Timetable } from "./js/timetable.js";

/** The page object. The visitor's clicks and the assistant's tools call the same methods. */
export class App {
  static page = null;

  constructor() {
    this.timetable = new Timetable(SHOP);
    this.form = document.querySelector("#booking-form");
    this.service = document.querySelector("#service");
    this.date = document.querySelector("#date");
    this.time = document.querySelector("#time");
    this.message = document.querySelector("#booking-message");
    this.booking = null;
  }

  start() {
    this.date.min = Timetable.isoDate(new Date());
    this.date.value = App.nextOpenDay(this.timetable);
    this.service.addEventListener("change", () => this.showTimes());
    this.date.addEventListener("change", () => this.showTimes());
    this.form.addEventListener("submit", (event) => {
      event.preventDefault();
      this.book();
    });
    this.showTimes();
    this.fillFromLink();
  }

  /** Links from an errand planner carry the visit, such as ?service=oil&date=…&time=… */
  fillFromLink() {
    const query = new URLSearchParams(globalThis.location?.search ?? "");
    if (query.has("service")) {
      this.fill({ serviceId: query.get("service"), date: query.get("date") ?? "", time: query.get("time") ?? "" });
    }
  }

  static nextOpenDay(timetable) {
    const day = new Date();
    for (let ahead = 0; ahead < 8; ahead += 1) {
      const text = Timetable.isoDate(day);
      if (timetable.freeTimes(SHOP.services[0].id, text).length) {
        return text;
      }
      day.setDate(day.getDate() + 1);
    }
    return Timetable.isoDate(new Date());
  }

  /** What the page shows, as plain data for the assistant. */
  getServices() {
    return {
      shop: SHOP.name, kind: SHOP.kind, street: SHOP.street, page: SHOP.page, today: Timetable.isoDate(new Date()),
      currency: "Bs (bolivianos)", services: SHOP.services, hours: SHOP.hours,
      form: { serviceId: this.service.value, date: this.date.value, time: this.time.value },
      booking: this.booking, notOffered: SHOP.cannot,
    };
  }

  findTimes({ serviceId, date }) {
    return App.times(this.timetable, serviceId, date);
  }

  /** The free times of one service on one day, for the page and for the bridge. */
  static times(timetable, serviceId, date) {
    if (!Timetable.parseDate(date)) {
      return { ok: false, reason: "Give a real date, such as 2027-01-09." };
    }
    const service = timetable.service(serviceId);
    const freeTimes = timetable.freeTimes(serviceId, date);
    const closed = !timetable.hours(date).length;
    return { ok: true, service: service.name, date, day: Timetable.dayName(date), minutes: service.minutes, priceBs: service.price, closed, freeTimes };
  }

  /** Fill the form in. The visitor still types their details and presses the button. */
  fill(request) {
    const reason = this.timetable.problem(request);
    if (reason) {
      this.say(reason, true);
      return { ok: false, reason };
    }
    this.service.value = request.serviceId;
    this.date.value = request.date;
    this.showTimes();
    this.time.value = request.time;
    this.say("The visit is filled in. Add your name and phone, then press Book this visit.");
    return { ok: true, filled: request, next: "The visitor types their name and phone and presses Book this visit." };
  }

  showTimes() {
    this.say("");
    const free = this.date.value ? this.timetable.freeTimes(this.service.value, this.date.value) : [];
    this.time.replaceChildren(...free.map((time) => new Option(time, time)));
    this.time.disabled = !free.length;
    if (!free.length && this.date.value) {
      this.say(`Nothing is free on ${Timetable.dayName(this.date.value)}. Try another day.`, true);
    }
  }

  book() {
    const request = { serviceId: this.service.value, date: this.date.value, time: this.time.value };
    const name = document.querySelector("#name").value.trim();
    const phone = document.querySelector("#phone").value.trim();
    const reason = this.timetable.problem(request) || App.detailProblem(name, phone);
    if (reason) {
      this.say(reason, true);
      return;
    }
    const service = this.timetable.service(request.serviceId);
    this.booking = { code: Timetable.code(SHOP.prefix), service: service.name, date: request.date, time: request.time, priceBs: service.price };
    this.say(`Booked. ${service.name}, ${Timetable.dayName(request.date)} at ${request.time}. Your code is ${this.booking.code}.`);
  }

  static detailProblem(name, phone) {
    if (name.length < 2) {
      return "Type your name.";
    }
    return /^[+\d][\d\s-]{6,}$/.test(phone) ? "" : "Type a phone number with at least 7 digits.";
  }

  say(text, isProblem = false) {
    this.message.textContent = text;
    this.message.className = isProblem ? "message problem" : "message";
  }
}

App.page = new App();
App.page.start();
