// The rules for one shop's day: what it does, when it opens and which times are free.
// It works on plain data (timetable.json), so the shop's page, the shop's bridge and
// Mandado's planner all use this same code and always agree on what is free.

const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const STEP = 15;

export class Timetable {
  /**
   * :param data: The content of a shop's timetable.json.
   */
  constructor(data) {
    this.data = data;
  }

  /** "09:30" to minutes after midnight. */
  static minutes(text) {
    const [hours, minutes] = text.split(":").map(Number);
    return hours * 60 + minutes;
  }

  /** Minutes after midnight to "09:30". */
  static clock(minutes) {
    return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
  }

  /** A Date to "2027-01-09", in the visitor's own time zone. */
  static isoDate(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  }

  /** "2027-01-09" to a Date at noon, or null when it is not a real day. */
  static parseDate(text) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
      return null;
    }
    const date = new Date(`${text}T12:00:00`);
    return !Number.isNaN(date.getTime()) && Timetable.isoDate(date) === text ? date : null;
  }

  /** A date as people read it, such as "Saturday 9 January". */
  static dayName(text) {
    return Timetable.parseDate(text).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
  }

  /**
   * The date each day name means now. After noon, today's name means next week: a visitor
   * who says "Saturday morning" on Saturday afternoon does not mean the morning that passed.
   */
  static nextDays(now = new Date()) {
    const days = {};
    for (let ahead = now.getHours() < 12 ? 0 : 1; Object.keys(days).length < 7; ahead += 1) {
      const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + ahead);
      days[day.toLocaleDateString("en-GB", { weekday: "long" })] = Timetable.isoDate(day);
    }
    return days;
  }

  serviceIds() {
    return this.data.services.map((service) => service.id);
  }

  service(id) {
    return this.data.services.find((service) => service.id === id) ?? null;
  }

  /** The opening blocks of a date, such as [["09:00", "12:30"]]. Empty when closed. */
  hours(date) {
    return this.data.hours[DAYS[Timetable.parseDate(date).getDay()]] ?? [];
  }

  /**
   * Every time a service can start on a date.
   *
   * :param serviceId: The service's id.
   * :param date: The day, as "2027-01-09".
   * :param now: The current time, so times already gone today are left out.
   * :return: Start times such as ["09:00", "09:15"].
   */
  freeTimes(serviceId, date, now = new Date()) {
    const length = this.service(serviceId).minutes;
    const today = Timetable.isoDate(now);
    if (date < today) {
      return [];
    }
    const earliest = date === today ? now.getHours() * 60 + now.getMinutes() + 10 : 0;
    const busy = (this.data.busy[DAYS[Timetable.parseDate(date).getDay()]] ?? []).map(([from, to]) => [Timetable.minutes(from), Timetable.minutes(to)]);
    const free = [];
    for (const [open, close] of this.hours(date)) {
      for (let start = Timetable.minutes(open); start + length <= Timetable.minutes(close); start += STEP) {
        const taken = busy.some(([from, to]) => start < to && start + length > from);
        if (start >= earliest && !taken) {
          free.push(Timetable.clock(start));
        }
      }
    }
    return free;
  }

  /**
   * Say why a visit can't be booked.
   *
   * :param request: serviceId, date and time.
   * :return: The reason in plain words, or "" when it can.
   */
  problem({ serviceId, date, time }, now = new Date()) {
    const service = this.service(serviceId);
    if (!service) {
      return "This shop does not offer that service.";
    }
    if (!Timetable.parseDate(date)) {
      return "Give a real date, such as 2027-01-09.";
    }
    if (date < Timetable.isoDate(now)) {
      return "That day has already passed.";
    }
    if (!this.hours(date).length) {
      return `${this.data.name} is closed on ${Timetable.dayName(date)}.`;
    }
    const free = this.freeTimes(serviceId, date, now);
    if (!free.includes(time)) {
      const near = free.sort((a, b) => Math.abs(Timetable.minutes(a) - Timetable.minutes(time)) - Math.abs(Timetable.minutes(b) - Timetable.minutes(time))).slice(0, 3).sort();
      return near.length
        ? `${time} is not free for ${service.name}. The nearest free times are ${near.join(", ")}.`
        : `Nothing is free for ${service.name} on ${Timetable.dayName(date)}.`;
    }
    return "";
  }

  /** A demo booking code. Nothing is stored: a real shop would save it on its server. */
  static code(prefix) {
    const letters = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    const random = crypto.getRandomValues(new Uint8Array(5));
    return `${prefix}-${[...random].map((value) => letters[value % letters.length]).join("")}`;
  }
}
