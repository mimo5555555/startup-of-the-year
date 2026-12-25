// The street of the language being learned: Tokyo, Berlin, Amsterdam, Madrid or Moscow. Whatever the app asks about places it asks here:
// where to stand to talk to somebody, whose shop this is, who gets a bubble, which pins the maps show. `NPC_SPAWNS`, `SHOPS` and `DOORS` of
// @lw/world are Tokyo's alone (read directly, the goal card walked nowhere in the other four towns).
import { AMSTERDAM_DISTRICT, BERLIN_DISTRICT, MADRID_DISTRICT, MOSCOW_DISTRICT, TOKYO_DISTRICT, shopIdOf, type District } from '@lw/world';
import { TARGET, type Target } from '../target';

export const DISTRICTS: Record<Target, District> = { ja: TOKYO_DISTRICT, de: BERLIN_DISTRICT, nl: AMSTERDAM_DISTRICT, es: MADRID_DISTRICT, ru: MOSCOW_DISTRICT };

export const TOWN: District = DISTRICTS[TARGET];

/** where a person of this town stands (undefined: nobody of that name on this street) */
export const spawnOf = (characterId: string) => TOWN.npcSpawns.find((n) => n.id === characterId);

/** the shop a person of this town keeps, null for everybody else */
export function shopOf(characterId: string): string | null {
  const spawn = spawnOf(characterId);
  return spawn ? shopIdOf(spawn, TOWN.shops) : null;
}

/** who keeps a shop of this town */
export const keeperOf = (shopId: string): string | null => TOWN.npcSpawns.find((n) => shopIdOf(n, TOWN.shops) === shopId)?.id ?? null;
