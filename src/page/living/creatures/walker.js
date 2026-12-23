import { Creature } from './creature.js';

/** A creature that walks to and fro about its home, and stops for a while at each end. */
export class Walker extends Creature {
  walked = 0;

  way = 1;

  rests = 0;

  /** One moment of walking; `pace` is {speed, range, rest: [shortest, longest]} in metres and seconds. */
  walk({ speed, range, rest: [shortest, longest] }, dt) {
    this.walked += speed * dt;
    this.x += this.way * speed * dt;
    this.turnTo(this.way, dt);
    if (Math.abs(this.x - this.home) > range && Math.sign(this.x - this.home) === this.way) {
      this.way = -this.way;
      this.rests = shortest + (longest - shortest) * this.chance();
    }
  }

  /** Where a foot is, forward and up: planted for half of a step, swinging forward for the other. */
  footOf(ahead, stride, high) {
    const step = (this.walked / (2 * stride) + ahead) % 1;
    return step < 0.5 ? [stride * (0.5 - 2 * step), 0] : [stride * (2 * step - 1.5), high * Math.sin((step - 0.5) * 2 * Math.PI)];
  }
}
