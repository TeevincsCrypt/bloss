/** Colours shared by the whole game. */
export const COLOR = {
  charcoal: 0x25222e, coal: 0x17151f, ink: 0x0d0c14, slate: 0x353141, gold: 0xffb52e, paleGold: 0xffdc7a, deepGold: 0xb87412,
  violet: 0x8a4dff, lilac: 0xc4a2ff, ice: 0x9ad8ff, amber: 0xff9a1f, red: 0xff2a3c, green: 0x3dffa8,
};

export const RARITY_COLOR: Record<string, number> = { common: COLOR.paleGold, rare: 0x59b8ff, epic: 0xc07bff, legendary: COLOR.amber, relic: 0xa44bff };

/** Small repeatable variation, so tiles are not one flat sheet. */
export function noise(x: number, z: number): number {
  const n = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return n - Math.floor(n);
}
