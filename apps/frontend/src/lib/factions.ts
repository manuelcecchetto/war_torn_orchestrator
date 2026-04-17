import type { RankedWarFaction } from '../types';

export function isTesseractFaction(faction: RankedWarFaction): boolean {
  const name = faction.name.toLowerCase();
  return name.includes('tesseract') || faction.id === 53940;
}
