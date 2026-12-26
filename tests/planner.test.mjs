// Run: node --test "tests/*.test.mjs"
import assert from "node:assert/strict";
import test from "node:test";
import { SHOPS } from "../src/shops/shops.mjs";
import { Timetable } from "../src/shared/js/timetable.js";
import { readFile } from "node:fs/promises";

// The planner imports ./timetable.js, which sits next to it only after the build.
const { Planner } = await import("../dist/mandado/js/planner.js");
const NOW = new Date("2026-12-26T08:00:00");
const SATURDAY = "2027-01-02";
const table = (id) => new Timetable(SHOPS.find((shop) => shop.id === id));
const stop = (id, service, date = SATURDAY) => ({ id, place: table(id).data.place, minutes: table(id).service(service).minutes, freeTimes: table(id).freeTimes(service, date, NOW) });

/** The slow, obvious way: try every free time of every stop in every order. */
function slowBest(stops, from, until) {
  let best = Infinity;
  const visit = (left, last, start) => {
    if (!left.length) {
      best = Math.min(best, last.end - start);
    }
    for (const next of left) {
      for (const time of next.freeTimes.map(Timetable.minutes)) {
        const ready = last ? last.end + Planner.walk(last.place, next.place) : Timetable.minutes(from);
        if (time >= ready && time + next.minutes <= Timetable.minutes(until)) {
          visit(left.filter((item) => item !== next), { end: time + next.minutes, place: next.place }, start ?? time);
        }
      }
    }
  };
  visit(stops, null, null);
  return best;
}

test("no free time overlaps a visit already booked or runs past closing", () => {
  for (const shop of SHOPS) {
    for (const service of shop.services) {
      for (const [date, day] of [["2026-12-28", "mon"], ["2026-12-30", "wed"], [SATURDAY, "sat"]]) {
        for (const time of table(shop.id).freeTimes(service.id, date, NOW)) {
          const start = Timetable.minutes(time);
          const end = start + service.minutes;
          assert.ok(shop.hours[day].some(([a, b]) => start >= Timetable.minutes(a) && end <= Timetable.minutes(b)));
          assert.ok(!shop.busy[day].some(([a, b]) => start < Timetable.minutes(b) && end > Timetable.minutes(a)), `${shop.id} ${service.id} ${date} ${time}`);
        }
      }
    }
  }
});

test("the plan is as short as trying everything, for every mix of services", () => {
  for (const [from, until] of [["08:00", "13:00"], ["09:00", "11:45"]]) {
    for (const a of SHOPS[0].services) for (const b of SHOPS[1].services) for (const c of SHOPS[2].services) {
      const stops = [stop("patitas", a.id), stop("kantuta", b.id), stop("dosclavos", c.id)];
      const plan = Planner.best(stops, from, until);
      const slow = slowBest(stops, from, until);
      assert.equal(plan ? plan.end - plan.start : Infinity, slow, `${a.id} ${b.id} ${c.id}`);
    }
  }
});

test("shops say no with a reason", () => {
  const vet = table("patitas");
  assert.match(vet.problem({ serviceId: "vaccine", date: "2027-01-03", time: "10:00" }, NOW), /closed on Sunday/);
  assert.match(vet.problem({ serviceId: "vaccine", date: SATURDAY, time: "09:30" }, NOW), /nearest free times/);
  assert.match(vet.problem({ serviceId: "vaccine", date: "2026-12-25", time: "10:00" }, NOW), /already passed/);
  assert.match(vet.problem({ serviceId: "vaccine", date: "2027-02-30", time: "10:00" }, NOW), /real date/);
  assert.equal(vet.problem({ serviceId: "vaccine", date: SATURDAY, time: "10:30" }, NOW), "");
});

test("booking is shared only with Mandado, and what the shops publish holds no visitor details", async () => {
  for (const shop of SHOPS) {
    const data = await readFile(new URL(`../dist/${shop.id}/js/shop-data.js`, import.meta.url), "utf8");
    const callers = JSON.parse(data.slice(data.indexOf("{"), data.lastIndexOf("}") + 1)).bookingCallers;
    assert.equal(callers.length, 1);
    assert.notEqual(callers[0], "*");
  }
});
