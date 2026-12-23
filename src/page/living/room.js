/** Where something may grow or live: never where a thing, a door, a weigh-stone or the flag stands. */
const STEEP = 0.75;
const REACH = 0.3;
const FLAG_ROOM = 0.8;
const THING_ROOM = 0.35;

/** The stretches of a level that belong to its rules, as [from, to]. */
function takenIn({ things = [], doors = [], flag }) {
  const ofThings = things.filter(({ box, speed }) => !box || speed[1] > 0).map(({ box, from, to }) => (box ? [box[0], box[2]] : [from, to]));
  const ofDoors = doors.flatMap(({ shape, plate }) => {
    const xs = shape.map(([x]) => x);
    return [plate, [Math.min(...xs), Math.max(...xs)]];
  });
  return [...ofThings, ...ofDoors, [flag - FLAG_ROOM, flag + FLAG_ROOM]];
}

/** Gives a test for places: is there ground at x, not steep, and free for `room` metres to both sides? */
export function roomIn(level, ground) {
  const taken = takenIn(level);
  return (x, room = 0) => {
    if (taken.some(([from, to]) => x > from - THING_ROOM - room && x < to + THING_ROOM + room)) return false;
    const y = ground.heightAt(x);
    return y !== null && [-REACH - room, -room / 2, room / 2, REACH + room].every((step) => {
      const beside = ground.heightAt(x + step);
      return beside !== null && Math.abs(beside - y) <= STEEP * Math.max(REACH, Math.abs(step));
    });
  };
}
