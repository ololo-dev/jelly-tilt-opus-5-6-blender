/** Who stands before whom in the tables, and what a name may be. */
export const LONGEST_NAME = 12;
/** The name under which the walkthroughs stand in the tables. */
export const HOUSE = 'Old Valley';
export const ROWS = 10;

/** 1 to 12 letters or signs, shown as typed; blanks alone are no name, nor are signs that cannot be seen. */
export function isName(name) {
  return typeof name === 'string' && name.trim() !== '' && [...name].length <= LONGEST_NAME && !/[\p{Cc}\p{Cf}\p{Cs}\u2028\u2029]/u.test(name);
}

/** More stars first, then the shorter time, then the earlier run. */
export const compareRuns = (a, b) => b.stars - a.stars || a.time - b.time || a.at - b.at;

/** Gives every run its place, and cuts the table; `name` is whose own row is wanted as well. */
export function tableOf(runs, name) {
  const all = runs.toSorted(compareRuns).map((run, i) => ({ ...run, place: i + 1 }));
  return { rows: all.slice(0, ROWS), own: all.find((run) => run.name === name) ?? null, count: all.length };
}
