// VALORANT crosshair profile code: model, parse and encode.
// Format: "0" followed by ";key;value" pairs. Section markers "P" (primary), "A" (ADS) and
// "S" (sniper) switch the section the following keys belong to; keys before any marker are general.
// Values that equal the in-game defaults are omitted, so the default crosshair is just "0".

export interface LineSet {
  enabled: boolean
  width: number // thickness 0-10
  length: number
  vertical: { enabled: boolean; length: number }
  offset: number
  alpha: number // 0-1
  moveMul: { enabled: boolean; mul: number } // movement error
  fireMul: { enabled: boolean; mul: number } // firing error
}

export interface AimProfile {
  color: number // 0-7 preset, 8 = custom
  hexColor: { enabled: boolean; value: string } // RRGGBBAA
  outlines: { enabled: boolean; width: number; alpha: number }
  dot: { enabled: boolean; width: number; alpha: number }
  overwriteFireMul: boolean
  inner: LineSet
  outer: LineSet
}

export interface SniperProfile {
  color: number
  hexColor: { enabled: boolean; value: string }
  dot: { enabled: boolean; width: number; alpha: number }
}

export interface Crosshair {
  general: { advancedOptions: boolean; adsUsePrimary: boolean; overwriteAllPrimary: boolean; hideOnFire: boolean; followSpectating: boolean }
  primary: AimProfile
  ads: AimProfile
  sniper: SniperProfile
}

export const CROSSHAIR_COLORS = [
  { name: '白', hex: '#FFFFFF' },
  { name: '緑', hex: '#00FF00' },
  { name: '黄緑', hex: '#7FFF00' },
  { name: '緑黄', hex: '#DFFF00' },
  { name: '黄', hex: '#FFFF00' },
  { name: 'シアン', hex: '#00FFFF' },
  { name: 'ピンク', hex: '#FF00FF' },
  { name: '赤', hex: '#FF0000' }
] as const
export const CUSTOM_COLOR = 8

const lines = (length: number, offset: number, alpha: number, moveOn: boolean): LineSet => ({
  enabled: true,
  width: 2,
  length,
  vertical: { enabled: false, length },
  offset,
  alpha,
  moveMul: { enabled: moveOn, mul: 1 },
  fireMul: { enabled: true, mul: 1 }
})

const aim = (): AimProfile => ({
  color: 0,
  hexColor: { enabled: false, value: 'FFFFFFFF' },
  outlines: { enabled: true, width: 1, alpha: 0.5 },
  dot: { enabled: false, width: 2, alpha: 1 },
  overwriteFireMul: false,
  inner: lines(6, 3, 0.8, false),
  outer: lines(2, 10, 0.35, true)
})

export function defaultCrosshair(): Crosshair {
  return {
    general: { advancedOptions: false, adsUsePrimary: true, overwriteAllPrimary: false, hideOnFire: true, followSpectating: true },
    primary: aim(),
    ads: aim(),
    sniper: { color: 7, hexColor: { enabled: false, value: 'FFFFFFFF' }, dot: { enabled: true, width: 1, alpha: 0.75 } }
  }
}

type Kind = 'bool' | 'int' | 'float' | 'hex'
interface Field {
  section: '0' | 'P' | 'A' | 'S'
  key: string
  path: string
  kind: Kind
  min: number
  max: number
}

// Order matters: it is the order keys are written in a generated code.
const FIELDS: Field[] = (() => {
  const f: Field[] = []
  const add = (section: Field['section'], key: string, path: string, kind: Kind, min = 0, max = 1) => f.push({ section, key, path, kind, min, max })
  add('0', 'p', 'general.adsUsePrimary', 'bool')
  add('0', 'c', 'general.overwriteAllPrimary', 'bool')
  add('0', 's', 'general.advancedOptions', 'bool')
  for (const [sec, p] of [['P', 'primary'], ['A', 'ads']] as const) {
    add(sec, 'c', `${p}.color`, 'int', 0, 8)
    add(sec, 'u', `${p}.hexColor.value`, 'hex')
    add(sec, 'h', `${p}.outlines.enabled`, 'bool')
    add(sec, 't', `${p}.outlines.width`, 'int', 1, 6)
    add(sec, 'o', `${p}.outlines.alpha`, 'float')
    add(sec, 'd', `${p}.dot.enabled`, 'bool')
    add(sec, 'b', `${p}.hexColor.enabled`, 'bool')
    add(sec, 'z', `${p}.dot.width`, 'int', 1, 6)
    add(sec, 'a', `${p}.dot.alpha`, 'float')
    if (sec === 'P') {
      add(sec, 'f', 'general.hideOnFire', 'bool')
      add(sec, 's', 'general.followSpectating', 'bool')
    }
    add(sec, 'm', `${p}.overwriteFireMul`, 'bool')
    for (const [n, ls, maxLen, maxOff] of [['0', 'inner', 20, 20], ['1', 'outer', 10, 40]] as const) {
      add(sec, `${n}b`, `${p}.${ls}.enabled`, 'bool')
      add(sec, `${n}t`, `${p}.${ls}.width`, 'int', 0, 10)
      add(sec, `${n}l`, `${p}.${ls}.length`, 'int', 0, maxLen)
      add(sec, `${n}v`, `${p}.${ls}.vertical.length`, 'int', 0, 20)
      add(sec, `${n}g`, `${p}.${ls}.vertical.enabled`, 'bool')
      add(sec, `${n}o`, `${p}.${ls}.offset`, 'int', 0, maxOff)
      add(sec, `${n}a`, `${p}.${ls}.alpha`, 'float')
      add(sec, `${n}m`, `${p}.${ls}.moveMul.enabled`, 'bool')
      add(sec, `${n}f`, `${p}.${ls}.fireMul.enabled`, 'bool')
      add(sec, `${n}s`, `${p}.${ls}.moveMul.mul`, 'float', 0, 3)
      add(sec, `${n}e`, `${p}.${ls}.fireMul.mul`, 'float', 0, 3)
    }
  }
  add('S', 'b', 'sniper.hexColor.enabled', 'bool')
  add('S', 'c', 'sniper.color', 'int', 0, 8)
  add('S', 't', 'sniper.hexColor.value', 'hex')
  add('S', 'd', 'sniper.dot.enabled', 'bool')
  add('S', 's', 'sniper.dot.width', 'float', 0, 4)
  add('S', 'o', 'sniper.dot.alpha', 'float')
  return f
})()
const FIELD_BY_KEY = new Map(FIELDS.map((f) => [`${f.section}:${f.key}`, f]))
const SECTIONS = ['P', 'A', 'S']

function getPath(obj: any, path: string): any {
  return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj)
}
function setPath(obj: any, path: string, value: unknown): void {
  const keys = path.split('.')
  const last = keys.pop()!
  let o = obj
  for (const k of keys) o = o[k]
  o[last] = value
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

export class CrosshairCodeError extends Error {}

/** Parse a crosshair code. Unknown keys and malformed values are skipped; out-of-range numbers are clamped. */
export function parseCrosshairCode(input: string): Crosshair {
  const code = input.trim()
  if (!/^0[a-zA-Z0-9;.]*$/.test(code)) throw new CrosshairCodeError('クロスヘアコードの形式ではありません（「0;」で始まるコードを貼り付けてください）')
  const result = defaultCrosshair()
  const parts = code.split(';')
  let section: Field['section'] = '0'
  const seen = new Set<string>()
  let i = 1
  while (i < parts.length) {
    const token = parts[i]
    if (SECTIONS.includes(token)) {
      if (seen.has(token)) break // a repeated section ends the code
      seen.add(token)
      section = token as Field['section']
      i += 1
      continue
    }
    const raw = parts[i + 1]
    i += 2
    const field = FIELD_BY_KEY.get(`${section}:${token}`)
    if (!field || raw === undefined || raw === '') continue
    if (field.kind === 'hex') {
      if (!/^[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(raw)) continue
      setPath(result, field.path, (raw.length === 6 ? raw + 'FF' : raw).toUpperCase())
      continue
    }
    const n = Number(raw)
    if (!Number.isFinite(n)) continue
    if ((field.kind === 'int' || field.kind === 'bool') && !Number.isInteger(n)) continue
    const v = clamp(n, field.min, field.max)
    setPath(result, field.path, field.kind === 'bool' ? v !== 0 : v)
  }
  for (const p of [result.primary, result.ads, result.sniper]) p.hexColor.enabled = p.color === CUSTOM_COLOR
  return result
}

/** Build the shortest code for a crosshair (only values that differ from the defaults). */
export function encodeCrosshairCode(input: Crosshair): string {
  const x: Crosshair = JSON.parse(JSON.stringify(input))
  for (const p of [x.primary, x.ads, x.sniper]) p.hexColor.enabled = p.color === CUSTOM_COLOR
  const def = defaultCrosshair()
  const skipped = (f: Field): boolean => {
    if (f.section === 'A' && (!x.general.advancedOptions || x.general.adsUsePrimary)) return true
    if (f.section === 'S' && !x.general.advancedOptions) return true
    if (f.path.endsWith('hexColor.value') && !getPath(x, f.path.replace('.value', '.enabled'))) return true
    // a disabled line set only stores its "off" switch
    const m = /^(primary|ads)\.(inner|outer)\.(.+)$/.exec(f.path)
    if (m && m[3] !== 'enabled' && !(x as any)[m[1]][m[2]].enabled) return true
    return false
  }
  let out = '0'
  let section = '0'
  for (const f of FIELDS) {
    if (skipped(f)) continue
    const v = getPath(x, f.path)
    if (v === getPath(def, f.path)) continue
    if (f.section !== section) {
      section = f.section
      out += `;${section}`
    }
    out += `;${f.key};${formatValue(f, v)}`
  }
  return out
}

function formatValue(f: Field, v: unknown): string {
  if (f.kind === 'bool') return v ? '1' : '0'
  if (f.kind === 'hex') return String(v).toUpperCase()
  const n = Number(v)
  return f.kind === 'int' ? String(Math.round(n)) : String(Math.round(n * 1000) / 1000)
}

export function isCrosshairCode(text: string): boolean {
  try {
    parseCrosshairCode(text)
    return true
  } catch {
    return false
  }
}

/** Fill colour (#RRGGBB) of a profile. */
export function profileColor(p: { color: number; hexColor: { value: string } }): string {
  if (p.color === CUSTOM_COLOR) return `#${p.hexColor.value.slice(0, 6)}`
  return CROSSHAIR_COLORS[p.color]?.hex ?? '#FFFFFF'
}

/** A random but usable crosshair (small, readable values). */
export function randomCrosshair(rand: () => number = Math.random): Crosshair {
  const c = defaultCrosshair()
  const ri = (a: number, b: number) => a + Math.floor(rand() * (b - a + 1))
  const rf = (a: number, b: number) => Math.round((a + rand() * (b - a)) * 20) / 20
  const p = c.primary
  p.color = ri(0, 7)
  p.outlines = { enabled: rand() < 0.6, width: ri(1, 2), alpha: rf(0.3, 1) }
  p.dot = { enabled: rand() < 0.4, width: ri(1, 4), alpha: 1 }
  p.inner = { ...p.inner, enabled: true, width: ri(1, 4), length: ri(1, 10), offset: ri(0, 6), alpha: rf(0.6, 1), fireMul: { enabled: rand() < 0.3, mul: 1 }, moveMul: { enabled: false, mul: 1 } }
  p.outer = { ...p.outer, enabled: rand() < 0.3, width: ri(1, 3), length: ri(1, 6), offset: ri(6, 14), alpha: rf(0.3, 0.8) }
  if (p.inner.length === 0 && !p.dot.enabled) p.dot.enabled = true
  return c
}

export interface SavedCrosshair {
  id: string
  name: string
  code: string
  createdAt: string
}
