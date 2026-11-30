import { describe, expect, it } from 'vitest'
import { defaultCrosshair, encodeCrosshairCode, parseCrosshairCode, randomCrosshair } from '../src/core'

describe('クロスヘアコード', () => {
  it('the default crosshair is "0" and parses back to the defaults', () => {
    expect(encodeCrosshairCode(defaultCrosshair())).toBe('0')
    expect(parseCrosshairCode('0')).toEqual(defaultCrosshair())
  })

  it('parses a typical in-game code', () => {
    const c = parseCrosshairCode('0;P;c;5;t;1;o;1;0l;4;0o;2;0a;1;0f;0;1b;0')
    expect(c.primary.color).toBe(5)
    expect(c.primary.outlines.alpha).toBe(1)
    expect(c.primary.inner).toMatchObject({ length: 4, offset: 2, alpha: 1, fireMul: { enabled: false } })
    expect(c.primary.outer.enabled).toBe(false)
    // shortest form drops default values (outline width 1 is the default)
    expect(encodeCrosshairCode(c)).toBe('0;P;c;5;o;1;0l;4;0o;2;0a;1;0f;0;1b;0')
  })

  it('handles custom colours, advanced ADS/sniper sections and general flags', () => {
    const c = defaultCrosshair()
    c.general.advancedOptions = true
    c.general.adsUsePrimary = false
    c.general.hideOnFire = false
    c.primary.color = 8
    c.primary.hexColor.value = '12AB34FF'
    c.ads.dot = { enabled: true, width: 3, alpha: 1 }
    c.sniper.color = 1
    c.sniper.dot.width = 2.5
    const code = encodeCrosshairCode(c)
    expect(code).toBe('0;p;0;s;1;P;c;8;u;12AB34FF;b;1;f;0;A;d;1;z;3;S;c;1;s;2.5')
    expect(parseCrosshairCode(code)).toEqual({ ...c, primary: { ...c.primary, hexColor: { enabled: true, value: '12AB34FF' } } })
  })

  it('omits ADS/sniper sections when advanced options are off', () => {
    const c = defaultCrosshair()
    c.ads.color = 3
    c.sniper.color = 2
    expect(encodeCrosshairCode(c)).toBe('0')
  })

  it('a disabled line set stores only its off switch', () => {
    const c = defaultCrosshair()
    c.primary.outer.enabled = false
    c.primary.outer.length = 9
    expect(encodeCrosshairCode(c)).toBe('0;P;1b;0')
  })

  it('clamps out-of-range values, skips junk and accepts 6-digit hex', () => {
    const c = parseCrosshairCode('0;P;0l;99;0t;3.5;zz;1;c;8;u;ABCDEF;0a;')
    expect(c.primary.inner.length).toBe(20)
    expect(c.primary.inner.width).toBe(2) // non-integer → ignored
    expect(c.primary.hexColor).toEqual({ enabled: true, value: 'ABCDEFFF' })
  })

  it('rejects text that is not a crosshair code', () => {
    expect(() => parseCrosshairCode('hello')).toThrow()
    expect(() => parseCrosshairCode('0;P;c;<script>')).toThrow()
  })

  it('random crosshairs always round-trip', () => {
    let seed = 7
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    for (let i = 0; i < 200; i++) {
      const c = randomCrosshair(rand)
      const code = encodeCrosshairCode(c)
      expect(encodeCrosshairCode(parseCrosshairCode(code))).toBe(code)
    }
  })
})
