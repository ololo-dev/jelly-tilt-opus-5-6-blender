/** The numbers of the world, all in metres, seconds and radians. */

export const STEPS_PER_SECOND = 120;
export const STEP = 1 / STEPS_PER_SECOND;

export const GRAVITY = 10;

export const MAX_TILT = Math.PI / 6;
/** Level to full tilt in half a second. */
export const TILT_SPEED = MAX_TILT / 0.5;

export const FULL_CHARGE_TIME = 0.5;
export const FULL_BUMP_SPEED = 7;

export const FLAG_REACH = 1;
export const FLAG_HEIGHT = 2.4;

/** Radius of a single; a blob of size n has n times the body. */
export const SINGLE_RADIUS = 0.5;

export const BERRY_RADIUS = 0.18;
/** A blob is lost this far below the lowest ground of its level. */
export const LOST_BELOW = 10;
