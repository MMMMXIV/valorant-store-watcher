// Mouse sensitivity conversion by matching the 360° distance (how far the mouse travels for one full turn).
// Every game turns the camera by `sens * yaw` degrees per mouse count, so
//   counts per 360° = 360 / (sens * yaw)      cm per 360° = counts / DPI * 2.54
// and the matching sensitivity in another game is  sens2 = sens1 * yaw1 * dpi1 / (yaw2 * dpi2).

export interface SensGame {
  id: string
  name: string
  /** degrees turned per mouse count at sensitivity 1 */
  yaw: number
  /** typical in-game step, used for rounding the shown value */
  decimals: number
  unit?: string
  note?: string
  custom?: boolean
}

const SOURCE = 0.022
const ACTIVISION = 0.0066

/** Built-in games (hipfire / normal look sensitivity). */
export const SENS_GAMES: SensGame[] = [
  { id: 'valorant', name: 'VALORANT', yaw: 0.07, decimals: 3 },
  { id: 'cs2', name: 'Counter-Strike 2', yaw: SOURCE, decimals: 3 },
  { id: 'apex', name: 'Apex Legends', yaw: SOURCE, decimals: 2 },
  { id: 'overwatch2', name: 'Overwatch 2', yaw: ACTIVISION, decimals: 2 },
  { id: 'cod', name: 'Call of Duty（Warzone / MW / BO）', yaw: ACTIVISION, decimals: 2, note: '「マウス感度」の値（ADSは別設定）' },
  { id: 'fortnite', name: 'Fortnite', yaw: 0.005555, decimals: 1, unit: '%', note: 'X軸感度（%表示）' },
  { id: 'r6', name: 'Rainbow Six Siege', yaw: 0.00572958, decimals: 0, note: '感度倍率（MouseSensitivityMultiplierUnit）が初期値0.02の場合' },
  { id: 'marvel-rivals', name: 'Marvel Rivals', yaw: 0.0175, decimals: 2 },
  { id: 'tarkov', name: 'Escape from Tarkov', yaw: 0.125, decimals: 3 },
  { id: 'tf2', name: 'Team Fortress 2', yaw: SOURCE, decimals: 3 },
  { id: 'titanfall2', name: 'Titanfall 2', yaw: SOURCE, decimals: 2 },
  { id: 'quake', name: 'Quake Champions / Quake Live', yaw: SOURCE, decimals: 3 },
  { id: 'source', name: 'Source / GoldSrc系（Half-Life, L4D2, GMod など）', yaw: SOURCE, decimals: 3 }
]

export const CM_PER_INCH = 2.54

const valid = (n: number) => Number.isFinite(n) && n > 0

export function countsPer360(sens: number, yaw: number): number {
  return 360 / (sens * yaw)
}

export function cmPer360(sens: number, yaw: number, dpi: number): number {
  return (countsPer360(sens, yaw) / dpi) * CM_PER_INCH
}

export interface ConversionResult {
  sens: number
  rounded: number
  cm360: number
  in360: number
  edpiFrom: number
  edpiTo: number
}

export function convertSensitivity(from: SensGame, sens: number, dpiFrom: number, to: SensGame, dpiTo: number): ConversionResult | null {
  if (![sens, dpiFrom, dpiTo, from.yaw, to.yaw].every(valid)) return null
  const out = (sens * from.yaw * dpiFrom) / (to.yaw * dpiTo)
  const cm = cmPer360(sens, from.yaw, dpiFrom)
  const p = 10 ** to.decimals
  return { sens: out, rounded: Math.round(out * p) / p, cm360: cm, in360: cm / CM_PER_INCH, edpiFrom: sens * dpiFrom, edpiTo: out * dpiTo }
}

/** The sensitivity that gives a wanted cm/360 in a game. */
export function sensForCm360(game: SensGame, cm: number, dpi: number): number | null {
  if (![cm, dpi, game.yaw].every(valid)) return null
  return (360 * CM_PER_INCH) / (cm * dpi * game.yaw)
}

/**
 * Work out an unknown game's yaw from a measurement: at sensitivity `sens` and `dpi`,
 * a full 360° turn took `cm` centimetres of mouse travel.
 */
export function yawFromMeasurement(sens: number, dpi: number, cm: number): number | null {
  if (![sens, dpi, cm].every(valid)) return null
  return (360 * CM_PER_INCH) / (cm * dpi * sens)
}

/**
 * Work out an unknown game's yaw from a known equivalent: sensitivity `sens` in that game feels the same
 * (same 360° distance at the same DPI) as `refSens` in the reference game.
 */
export function yawFromEquivalent(sens: number, ref: SensGame, refSens: number): number | null {
  if (![sens, refSens, ref.yaw].every(valid)) return null
  return (refSens * ref.yaw) / sens
}

export function formatSens(n: number, decimals: number): string {
  if (!Number.isFinite(n)) return '—'
  return n.toFixed(decimals).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')
}
