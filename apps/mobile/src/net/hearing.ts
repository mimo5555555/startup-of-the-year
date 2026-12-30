// How loud a friend's voice is in a shared world (docs/SHARED_WORLD.md): by how far away they stand, as in a real street. Close together it
// is a normal conversation; walking apart it fades, and from HEAR_NONE_M on, or in another place (a building, another town), it is silent.
import type { Pose } from '../../../../api/_lib/worldproto';

/** up to this distance a voice is at its full loudness */
export const HEAR_FULL_M = 4;
/** from this distance on nothing is heard: about a third of a street, seven seconds of walking */
export const HEAR_NONE_M = 30;

/** 1 close by, 0 out of earshot; in between it falls quickly at first and then fades out softly, as sound does */
export function hearing(metres: number): number {
  if (!(metres > HEAR_FULL_M)) return Number.isNaN(metres) ? 0 : 1;
  if (metres >= HEAR_NONE_M) return 0;
  const left = 1 - (metres - HEAR_FULL_M) / (HEAR_NONE_M - HEAR_FULL_M);
  return left * left;
}

/** how far apart two players are, in metres; in two different places they are out of each other's earshot */
export const apart = (a: Pose, b: Pose): number => (a.place === b.place ? Math.hypot(a.x - b.x, a.z - b.z) : Infinity);

/** what the sheet says about it */
export type Hear = 'near' | 'low' | 'none';
export const hearOf = (loud: number): Hear => (loud >= 0.5 ? 'near' : loud > 0 ? 'low' : 'none');

/** One step (a tenth of a second) from how loud a voice is to how loud it should be: no jumps when somebody turns up or goes indoors. */
export function towards(now: number, goal: number): number {
  const next = now + (goal - now) * 0.35;
  return Math.abs(goal - next) < 0.01 ? goal : next;
}
