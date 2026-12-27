/** A 5x7 block alphabet, so every sign in the museum is built from voxels. */
import type { Layer, Voxels } from './voxels.js';

const GLYPHS: Record<string, string> = {
  A: '01110100011000111111100011000110001', B: '11110100011000111110100011000111110', C: '01111100001000010000100001000001111',
  D: '11110100011000110001100011000111110', E: '11111100001000011110100001000011111', G: '01111100001000010111100011000101111',
  H: '10001100011000111111100011000110001', I: '11111001000010000100001000010011111', L: '10000100001000010000100001000011111',
  M: '10001110111010110101100011000110001', N: '10001110011010110011100011000110001', O: '01110100011000110001100011000101110',
  R: '11110100011000111110101001001010001', S: '01111100001000001110000010000111110', T: '11111001000010000100001000010000100',
  U: '10001100011000110001100011000101110', V: '10001100011000110001100010101000100', X: '10001100010101000100010101000110001',
  Y: '10001100010101000100001000010000100', Z: '11111000010001000100010001000011111',
};

/** Writes `text` centred at (x, y, z), readable from the side `yaw` points to: 0 faces +z, PI faces -z. */
export function writeText(voxels: Voxels, text: string, x: number, y: number, z: number, yaw: number, cell: number, layer: Layer, hex: number, brightness = 1, depth = cell): void {
  const width = text.length * 6 - 1;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const sideways = Math.abs(sin) > 0.5;
  [...text].forEach((letter, index) => {
    const glyph = GLYPHS[letter];
    if (!glyph) return;
    for (let row = 0; row < 7; row++) {
      // Runs of cells become one long box.
      for (let column = 0; column < 5; column++) {
        if (glyph[row * 5 + column] !== '1') continue;
        let end = column;
        while (end + 1 < 5 && glyph[row * 5 + end + 1] === '1') end++;
        const length = (end - column + 1) * cell;
        const along = (index * 6 + (column + end) / 2 - (width - 1) / 2) * cell;
        voxels.box(layer, x + along * cos, y + (3 - row) * cell, z - along * sin, sideways ? depth : length, cell, sideways ? length : depth, hex, brightness);
        column = end;
      }
    }
  });
}
