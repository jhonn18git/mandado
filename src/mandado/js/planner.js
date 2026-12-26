// Puts the stops of an errand in the best order. Plain arithmetic, no model: the agents
// collect what each shop offers, and this decides whether the day really works.
import { Timetable } from "./timetable.js";

export class Planner {
  /** Walking minutes between two places on the town grid, one block a minute and a half. */
  static walk(a, b) {
    return Math.max(3, Math.round((Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1])) * 1.5));
  }

  /**
   * Find the shortest outing that visits every stop at a free time.
   *
   * Tries every order. For each first start time, every next stop takes the earliest
   * free time the visitor can reach on foot, which can never make a later stop worse.
   *
   * :param stops: Each with shop, place, minutes and freeTimes.
   * :param from: The earliest start, as "09:00".
   * :param until: The latest finish, as "13:00".
   * :return: {stops, start, end, walking} or null when no order works.
   */
  static best(stops, from, until) {
    let best = null;
    const earliest = Timetable.minutes(from);
    const latest = Timetable.minutes(until);
    for (const order of Planner.orders(stops)) {
      for (const firstTime of order[0].freeTimes) {
        const start = Timetable.minutes(firstTime);
        if (start < earliest) {
          continue;
        }
        const plan = Planner.follow(order, start, latest);
        if (plan && (!best || plan.end - plan.start < best.end - best.start || (plan.end - plan.start === best.end - best.start && plan.end < best.end))) {
          best = plan;
        }
      }
    }
    return best;
  }

  static follow(order, start, latest) {
    const placed = [];
    let end = start;
    let walking = 0;
    for (const [index, stop] of order.entries()) {
      const walk = index ? Planner.walk(order[index - 1].place, stop.place) : 0;
      const time = index ? stop.freeTimes.find((free) => Timetable.minutes(free) >= end + walk) : Timetable.clock(start);
      if (time === undefined || Timetable.minutes(time) + stop.minutes > latest) {
        return null;
      }
      placed.push({ ...stop, time, walk, wait: index ? Timetable.minutes(time) - end - walk : 0 });
      walking += walk;
      end = Timetable.minutes(time) + stop.minutes;
    }
    return { stops: placed, start, end, walking };
  }

  static orders(items) {
    if (items.length < 2) {
      return [items];
    }
    return items.flatMap((item, index) => Planner.orders(items.toSpliced(index, 1)).map((rest) => [item, ...rest]));
  }
}
