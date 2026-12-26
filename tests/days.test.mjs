import assert from "node:assert/strict";
import test from "node:test";
import { Timetable } from "../src/shared/js/timetable.js";

test("a day name never means a morning that has passed", () => {
  assert.equal(Timetable.nextDays(new Date("2026-12-26T09:00:00")).Saturday, "2026-12-26");
  assert.equal(Timetable.nextDays(new Date("2026-12-26T12:52:00")).Saturday, "2027-01-02");
  assert.equal(Timetable.nextDays(new Date("2026-12-26T12:52:00")).Sunday, "2026-12-27");
});

test("every day name has one date, across the new year", () => {
  const days = Timetable.nextDays(new Date("2026-12-30T18:00:00"));
  assert.deepEqual(Object.keys(days).sort(), ["Friday", "Monday", "Saturday", "Sunday", "Thursday", "Tuesday", "Wednesday"]);
  assert.equal(days.Friday, "2027-01-01");
});
