/**
 * The key that was pressed, by the name the game knows it by: 'w', 'e', 'arrowup', ' '. A letter goes by what is printed on the key; on a
 * keyboard that types another script (Arabic, Russian), by the Latin letter in the same place, so W A S D walk there too.
 */
export function keyOf(e: { key: string; code?: string }): string {
  const key = e.key.toLowerCase();
  const letter = /^Key([A-Z])$/.exec(e.code ?? '')?.[1];
  return letter && !/^[ -~]$/.test(key) ? letter.toLowerCase() : key;
}
