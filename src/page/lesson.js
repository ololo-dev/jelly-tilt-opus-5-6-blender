/**
 * What the player is told, and only when it is of use. `learned` holds the kinds
 * of events the player has already made happen.
 */
export function lessonFor({ blobs, doors, bumps }, learned) {
  if (!learned.has('bump') && bumps === 0) return 'tilt';
  const biggest = Math.max(0, ...blobs.map(({ body }) => body.size));
  if (doors.some(({ open, load, needs }) => !open && load > 0 && load < needs)) return 'weigh';
  if (doors.length > 0 && biggest >= 3 && !learned.has('split')) return 'split';
  if (blobs.length > 1 && !learned.has('join')) return 'gather';
  return null;
}
