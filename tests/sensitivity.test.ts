import { describe, expect, it } from 'vitest'
import { SENS_GAMES, cmPer360, convertSensitivity, formatSens, sensForCm360, yawFromEquivalent, yawFromMeasurement } from '../src/core'

const g = (id: string) => SENS_GAMES.find((x) => x.id === id)!

describe('感度コンバーター', () => {
  it('VALORANT → CS2 uses the well-known 3.181818 ratio', () => {
    const r = convertSensitivity(g('valorant'), 0.4, 800, g('cs2'), 800)!
    expect(r.sens).toBeCloseTo(1.272727, 5)
    expect(r.rounded).toBe(1.273)
    expect(r.edpiFrom).toBe(320)
  })

  it('cm/360 for VALORANT 0.4 @ 800 DPI is about 40.8 cm', () => {
    expect(cmPer360(0.4, 0.07, 800)).toBeCloseTo(40.82, 2)
    const r = convertSensitivity(g('valorant'), 0.4, 800, g('overwatch2'), 800)!
    expect(r.cm360).toBeCloseTo(40.82, 2)
    expect(r.sens).toBeCloseTo(4.2424, 3)
  })

  it('accounts for different DPI between the two games', () => {
    const r = convertSensitivity(g('cs2'), 2, 400, g('cs2'), 800)!
    expect(r.sens).toBeCloseTo(1, 10)
    expect(r.cm360).toBeCloseTo(cmPer360(1, 0.022, 800), 10)
  })

  it('round-trips between any two games', () => {
    for (const a of SENS_GAMES)
      for (const b of SENS_GAMES) {
        const there = convertSensitivity(a, 0.83, 1600, b, 800)!
        const back = convertSensitivity(b, there.sens, 800, a, 1600)!
        expect(back.sens).toBeCloseTo(0.83, 9)
      }
  })

  it('derives a custom game yaw from a measurement or a known equivalent', () => {
    // CS2 sens 1 at 800 DPI turns 360° in 360*2.54/(0.022*800) cm
    const cm = cmPer360(1, 0.022, 800)
    expect(yawFromMeasurement(1, 800, cm)).toBeCloseTo(0.022, 10)
    expect(yawFromEquivalent(3.181818, g('valorant'), 1)).toBeCloseTo(0.022, 6)
    expect(sensForCm360(g('valorant'), cm, 800)).toBeCloseTo(0.314286, 5)
  })

  it('rejects empty / zero / negative input', () => {
    expect(convertSensitivity(g('valorant'), 0, 800, g('cs2'), 800)).toBeNull()
    expect(convertSensitivity(g('valorant'), NaN, 800, g('cs2'), 800)).toBeNull()
    expect(convertSensitivity(g('valorant'), 0.4, -1, g('cs2'), 800)).toBeNull()
    expect(yawFromMeasurement(1, 800, 0)).toBeNull()
  })

  it('formats without trailing zeros', () => {
    expect(formatSens(0.4, 3)).toBe('0.4')
    expect(formatSens(5.04, 1)).toBe('5')
    expect(formatSens(12, 0)).toBe('12')
  })
})
