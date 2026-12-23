/** Small helpers for motion that must look the same at any picture rate. */

export const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

/** Moves `from` towards `to`, closing the share 1 - e^(-rate) of the gap each second. */
export const approach = (from, to, rate, dt) => to + (from - to) * Math.exp(-rate * dt);

/** The same angle between -π and π. */
export const wrapAngle = (angle) => angle - 2 * Math.PI * Math.round(angle / (2 * Math.PI));

/** A damped spring that a push sets swinging and that comes back to zero. */
export class Spring {
  constructor(stiffness, damping) {
    this.stiffness = stiffness;
    this.damping = damping;
    this.value = 0;
    this.speed = 0;
  }

  push(speed) {
    this.speed += speed;
  }

  advance(dt, rest = 0) {
    const parts = Math.max(1, Math.ceil(dt * 240));
    const part = dt / parts;
    for (let i = 0; i < parts; i += 1) {
      this.speed += (this.stiffness * (rest - this.value) - this.damping * this.speed) * part;
      this.value += this.speed * part;
    }
  }
}
