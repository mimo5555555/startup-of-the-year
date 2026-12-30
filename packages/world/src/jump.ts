// The jump (the space bar, the HUD's button): how high the feet are at each moment after the take-off. This player and the friends of a
// shared world follow the same curve: friends are only told that a jump began (`Jumper.count`), because a height that arrives ten times a
// second would be drawn as steps. Only the figure goes up; collisions, the camera and the place on the map stay on the ground.

/** how high the feet get, in metres */
export const JUMP_M = 0.8;
/** from the take-off to the landing, in seconds */
export const JUMP_S = 0.62;
/** a press this close to the landing is not lost: the next jump starts as the feet touch down */
export const JUMP_EARLY_S = 0.15;

/** The height of the feet `t` seconds after the take-off; 0 before it and from the landing on. */
export function jumpHeight(t: number): number {
  if (t <= 0 || t >= JUMP_S) return 0;
  const k = t / JUMP_S;
  return 4 * JUMP_M * k * (1 - k);
}

export class Jumper {
  /** how many jumps began so far */
  count = 0;
  /** seconds since the take-off; null on the ground */
  private t: number | null = null;
  private again = false;

  get inAir() {
    return this.t !== null;
  }

  /** A press: takes off, or (just before the landing) asks for one more jump. Returns whether a jump began now. */
  start(): boolean {
    if (this.t !== null) {
      if (JUMP_S - this.t <= JUMP_EARLY_S) this.again = true;
      return false;
    }
    this.t = 0;
    this.count++;
    return true;
  }

  /** One frame; returns the height of the feet. */
  step(dt: number): number {
    if (this.t === null) return 0;
    this.t += dt;
    if (this.t >= JUMP_S) {
      this.t = null;
      if (this.again) this.start();
      this.again = false;
    }
    return this.t === null ? 0 : jumpHeight(this.t);
  }

  /** Feet on the ground at once (a door, the map: the player is put somewhere else). */
  land() {
    this.t = null;
    this.again = false;
  }
}
