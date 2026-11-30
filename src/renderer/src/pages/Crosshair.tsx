import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  CROSSHAIR_COLORS,
  CUSTOM_COLOR,
  defaultCrosshair,
  encodeCrosshairCode,
  parseCrosshairCode,
  randomCrosshair,
  type AimProfile,
  type Crosshair,
  type LineSet,
  type SavedCrosshair
} from '../../../core/crosshair/code'
import { IconTrash } from '../components/Icons'
import { Button, Card, Toggle, inputCls, useToast } from '../components/ui'
import { api, errText } from '../lib/api'
import { drawCrosshair, type PreviewMode } from '../lib/crosshairDraw'
import { PageHeader } from './Dashboard'

type Tab = 'general' | 'primary' | 'ads' | 'sniper'

const BACKGROUNDS: Array<{ id: string; label: string; css: string }> = [
  { id: 'wall', label: '壁（明）', css: 'linear-gradient(160deg,#c9b79c 0%,#a8957a 55%,#7d6c57 100%)' },
  { id: 'sky', label: '空', css: 'linear-gradient(180deg,#7fb2e5 0%,#b9d6ef 60%,#d8c8a8 61%,#b49f7e 100%)' },
  { id: 'dark', label: '暗所', css: 'linear-gradient(160deg,#25272d 0%,#14161a 100%)' },
  { id: 'gray', label: 'グレー', css: '#7a7d84' }
]

const SCALE = 3
const CANVAS = 128

export function CrosshairPage() {
  const toast = useToast()
  const [ch, setCh] = useState<Crosshair>(defaultCrosshair)
  const [tab, setTab] = useState<Tab>('primary')
  const [mode, setMode] = useState<PreviewMode>('primary')
  const [bg, setBg] = useState(BACKGROUNDS[0].id)
  const [spread, setSpread] = useState(0)
  const [importText, setImportText] = useState('')
  const [saved, setSaved] = useState<SavedCrosshair[]>([])
  const [name, setName] = useState('')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const code = useMemo(() => encodeCrosshairCode(ch), [ch])

  useEffect(() => {
    void api()
      .crosshair.load()
      .then((list) => setSaved((list as SavedCrosshair[]).filter((x) => x && typeof x.code === 'string')))
      .catch(() => undefined)
  }, [])

  useEffect(() => {
    if (canvasRef.current) drawCrosshair(canvasRef.current, ch, mode, spread)
  }, [ch, mode, spread])

  // ADS / sniper tabs only matter with advanced options; keep the preview mode in sync with the tab
  useEffect(() => {
    if (tab === 'ads' || tab === 'sniper' || tab === 'primary') setMode(tab)
  }, [tab])
  useEffect(() => {
    if (!ch.general.advancedOptions) {
      setMode('primary')
      setTab((t) => (t === 'ads' || t === 'sniper' ? 'general' : t))
    }
  }, [ch.general.advancedOptions])

  const update = (fn: (d: Crosshair) => void) =>
    setCh((prev) => {
      const next: Crosshair = structuredClone(prev)
      fn(next)
      return next
    })

  const copy = async (text: string) => {
    try {
      await api().clipboard.writeText(text)
      toast('ok', 'コードをコピーしました。VALORANTの「設定 → クロスヘア → プロファイルをインポート」に貼り付けてください')
    } catch (e) {
      toast('err', errText(e))
    }
  }

  const load = (text: string) => {
    try {
      setCh(parseCrosshairCode(text))
      setImportText('')
      toast('ok', 'クロスヘアコードを読み込みました')
    } catch (e) {
      toast('err', e instanceof Error ? e.message : String(e))
    }
  }

  const pasteFromClipboard = async () => {
    const text = (await api().clipboard.readText()).trim()
    if (!text) return toast('err', 'クリップボードが空です')
    load(text)
  }

  const persist = async (list: SavedCrosshair[]) => {
    setSaved(list)
    try {
      await api().crosshair.save(list)
    } catch (e) {
      toast('err', `保存に失敗しました: ${errText(e)}`)
    }
  }

  const saveCurrent = () => {
    const label = name.trim() || `クロスヘア ${saved.length + 1}`
    void persist([{ id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`, name: label.slice(0, 60), code, createdAt: new Date().toISOString() }, ...saved])
    setName('')
    toast('ok', `「${label}」を保存しました`)
  }

  const adv = ch.general.advancedOptions
  const tabs: Array<{ id: Tab; label: string; disabled?: boolean }> = [
    { id: 'general', label: '一般' },
    { id: 'primary', label: 'プライマリ' },
    { id: 'ads', label: 'ADS', disabled: !adv },
    { id: 'sniper', label: 'スナイパー', disabled: !adv }
  ]

  return (
    <div className="space-y-6">
      <PageHeader title="クロスヘアジェネレーター" sub="CROSSHAIR" />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,440px)_minmax(0,1fr)]">
        {/* ---------- preview + code ---------- */}
        <div className="space-y-6">
          <Card title="プレビュー">
            <div className="flex flex-col items-center gap-4">
              <div className="relative overflow-hidden ring-1 ring-ink-600" style={{ width: CANVAS * SCALE, height: CANVAS * SCALE, background: BACKGROUNDS.find((b) => b.id === bg)?.css }}>
                <canvas ref={canvasRef} width={CANVAS} height={CANVAS} style={{ width: CANVAS * SCALE, height: CANVAS * SCALE, imageRendering: 'pixelated' }} />
              </div>
              <div className="flex w-full flex-wrap items-center justify-between gap-2 text-xs">
                <Segmented
                  value={mode}
                  onChange={(v) => setMode(v as PreviewMode)}
                  options={[
                    { id: 'primary', label: 'プライマリ' },
                    { id: 'ads', label: 'ADS', disabled: !adv },
                    { id: 'sniper', label: 'スナイパー', disabled: !adv }
                  ]}
                />
                <Segmented value={bg} onChange={setBg} options={BACKGROUNDS.map((b) => ({ id: b.id, label: b.label }))} />
              </div>
              <label className="flex w-full items-center gap-3 text-xs text-mute">
                <span className="shrink-0">射撃・移動エラーを再現</span>
                <input type="range" min={0} max={12} step={1} value={spread} onChange={(e) => setSpread(Number(e.target.value))} className="flex-1 accent-[#ff4655]" disabled={mode === 'sniper'} />
                <span className="w-8 text-right tabular-nums text-bone">{spread}</span>
              </label>
              <p className="w-full text-[11px] leading-relaxed text-mute">
                プレビューは1ピクセル＝ゲーム内1ピクセル（1080p基準）を{SCALE}倍に拡大した目安です。実際の見え方は解像度や背景で変わります。
              </p>
            </div>
          </Card>

          <Card title="クロスヘアコード">
            <div className="space-y-3">
              <div className="flex gap-2">
                <input readOnly value={code} className={`${inputCls} font-mono text-xs`} onFocus={(e) => e.currentTarget.select()} />
                <Button className="shrink-0 whitespace-nowrap" onClick={() => void copy(code)}>
                  コピー
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => setCh(randomCrosshair())}>
                  ランダム
                </Button>
                <Button variant="outline" onClick={() => setCh(defaultCrosshair())}>
                  初期値に戻す
                </Button>
              </div>
              <div className="border-t border-ink-700 pt-3">
                <div className="mb-2 text-xs font-semibold text-mute">コードを読み込む</div>
                <div className="flex gap-2">
                  <input
                    value={importText}
                    onChange={(e) => setImportText(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && importText.trim() && load(importText)}
                    placeholder="0;P;c;5;h;0;0l;4;0o;2;0a;1;0f;0;1b;0"
                    className={`${inputCls} font-mono text-xs`}
                  />
                  <Button variant="outline" className="shrink-0 whitespace-nowrap" disabled={!importText.trim()} onClick={() => load(importText)}>
                    読み込む
                  </Button>
                </div>
                <button className="mt-2 text-xs text-teal hover:underline" onClick={() => void pasteFromClipboard()}>
                  クリップボードから貼り付けて読み込む
                </button>
              </div>
            </div>
          </Card>

          <Card title={`保存したクロスヘア（${saved.length}）`}>
            <div className="mb-3 flex gap-2">
              <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="名前（例: いつものやつ）" className={inputCls} onKeyDown={(e) => e.key === 'Enter' && saveCurrent()} />
              <Button variant="outline" className="shrink-0 whitespace-nowrap" onClick={saveCurrent}>
                保存
              </Button>
            </div>
            {saved.length === 0 ? (
              <p className="text-xs text-mute">まだありません。今のクロスヘアに名前を付けて保存できます。</p>
            ) : (
              <ul className="divide-y divide-ink-700">
                {saved.map((s) => (
                  <li key={s.id} className="flex items-center gap-3 py-2">
                    <SavedThumb code={s.code} />
                    <button className="min-w-0 flex-1 text-left" onClick={() => load(s.code)} title="クリックで読み込む">
                      <div className="truncate text-sm font-semibold">{s.name}</div>
                      <div className="truncate font-mono text-[10px] text-mute">{s.code}</div>
                    </button>
                    <Button variant="ghost" className="!px-2 !py-1 text-xs" onClick={() => void copy(s.code)}>
                      コピー
                    </Button>
                    <button className="p-1 text-mute hover:text-crimson" title="削除" onClick={() => void persist(saved.filter((x) => x.id !== s.id))}>
                      <IconTrash />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        {/* ---------- editor ---------- */}
        <Card>
          <div className="mb-4 flex flex-wrap gap-1 border-b border-ink-700 pb-3">
            {tabs.map((t) => (
              <button
                key={t.id}
                disabled={t.disabled}
                title={t.disabled ? '一般タブの「詳細設定」をオンにすると編集できます' : undefined}
                onClick={() => setTab(t.id)}
                className={`px-4 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${tab === t.id ? 'bg-crimson text-white' : 'text-mute hover:bg-ink-700 hover:text-bone'}`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'general' && (
            <div className="divide-y divide-ink-700">
              <Toggle label="詳細設定" description="ADS用・スナイパー用のクロスヘアを個別に設定します" checked={adv} onChange={(v) => update((d) => void (d.general.advancedOptions = v))} />
              <Toggle label="射撃エラーでクロスヘアをフェード" checked={ch.general.hideOnFire} onChange={(v) => update((d) => void (d.general.hideOnFire = v))} />
              <Toggle label="観戦中のプレイヤーのクロスヘアを表示" checked={ch.general.followSpectating} onChange={(v) => update((d) => void (d.general.followSpectating = v))} />
              <Toggle
                label="すべてのプライマリクロスヘアを自分のもので上書き"
                description="観戦中も自分のプライマリクロスヘアで表示します"
                checked={ch.general.overwriteAllPrimary}
                onChange={(v) => update((d) => void (d.general.overwriteAllPrimary = v))}
              />
            </div>
          )}

          {tab === 'primary' && <AimEditor p={ch.primary} onChange={(fn) => update((d) => fn(d.primary))} />}

          {tab === 'ads' && (
            <div>
              <Toggle
                label="プライマリクロスヘアをコピー"
                description="オンのあいだ、ADS中もプライマリと同じクロスヘアを使います"
                checked={ch.general.adsUsePrimary}
                onChange={(v) => update((d) => void (d.general.adsUsePrimary = v))}
              />
              {ch.general.adsUsePrimary ? (
                <div className="mt-3 flex items-center gap-3">
                  <p className="text-xs text-mute">個別に設定するにはスイッチをオフにしてください。</p>
                  <Button variant="outline" className="text-xs" onClick={() => update((d) => void ((d.ads = structuredClone(d.primary)), (d.general.adsUsePrimary = false)))}>
                    プライマリを複製して編集
                  </Button>
                </div>
              ) : (
                <div className="mt-3 border-t border-ink-700 pt-3">
                  <AimEditor p={ch.ads} onChange={(fn) => update((d) => fn(d.ads))} />
                </div>
              )}
            </div>
          )}

          {tab === 'sniper' && (
            <div className="space-y-4">
              <ColorPicker value={ch.sniper.color} hex={ch.sniper.hexColor.value} onChange={(color, hex) => update((d) => void ((d.sniper.color = color), hex && (d.sniper.hexColor.value = hex)))} />
              <Section title="センタードット">
                <Toggle label="センタードットを表示" checked={ch.sniper.dot.enabled} onChange={(v) => update((d) => void (d.sniper.dot.enabled = v))} />
                <Slider label="不透明度" value={ch.sniper.dot.alpha} min={0} max={1} step={0.001} disabled={!ch.sniper.dot.enabled} onChange={(v) => update((d) => void (d.sniper.dot.alpha = v))} />
                <Slider label="太さ" value={ch.sniper.dot.width} min={0} max={4} step={0.1} disabled={!ch.sniper.dot.enabled} onChange={(v) => update((d) => void (d.sniper.dot.width = v))} />
              </Section>
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}

function AimEditor({ p, onChange }: { p: AimProfile; onChange: (fn: (p: AimProfile) => void) => void }) {
  const set = (fn: (p: AimProfile) => void) => onChange(fn)
  return (
    <div className="space-y-5">
      <ColorPicker value={p.color} hex={p.hexColor.value} onChange={(color, hex) => set((d) => void ((d.color = color), hex && (d.hexColor.value = hex)))} />
      <Section title="アウトライン">
        <Toggle label="アウトライン" checked={p.outlines.enabled} onChange={(v) => set((d) => void (d.outlines.enabled = v))} />
        <Slider label="不透明度" value={p.outlines.alpha} min={0} max={1} step={0.001} disabled={!p.outlines.enabled} onChange={(v) => set((d) => void (d.outlines.alpha = v))} />
        <Slider label="太さ" value={p.outlines.width} min={1} max={6} step={1} disabled={!p.outlines.enabled} onChange={(v) => set((d) => void (d.outlines.width = v))} />
      </Section>
      <Section title="センタードット">
        <Toggle label="センタードット" checked={p.dot.enabled} onChange={(v) => set((d) => void (d.dot.enabled = v))} />
        <Slider label="不透明度" value={p.dot.alpha} min={0} max={1} step={0.001} disabled={!p.dot.enabled} onChange={(v) => set((d) => void (d.dot.alpha = v))} />
        <Slider label="太さ" value={p.dot.width} min={1} max={6} step={1} disabled={!p.dot.enabled} onChange={(v) => set((d) => void (d.dot.width = v))} />
      </Section>
      <Toggle label="射撃エラーのオフセットをクロスヘアのオフセットで上書き" checked={p.overwriteFireMul} onChange={(v) => set((d) => void (d.overwriteFireMul = v))} />
      <LineEditor title="内側のライン" ls={p.inner} maxLen={20} maxOff={20} onChange={(fn) => set((d) => fn(d.inner))} />
      <LineEditor title="外側のライン" ls={p.outer} maxLen={10} maxOff={40} onChange={(fn) => set((d) => fn(d.outer))} />
    </div>
  )
}

function LineEditor({ title, ls, maxLen, maxOff, onChange }: { title: string; ls: LineSet; maxLen: number; maxOff: number; onChange: (fn: (l: LineSet) => void) => void }) {
  const off = !ls.enabled
  return (
    <Section title={title}>
      <Toggle label={`${title}を表示`} checked={ls.enabled} onChange={(v) => onChange((d) => void (d.enabled = v))} />
      <Slider label="不透明度" value={ls.alpha} min={0} max={1} step={0.001} disabled={off} onChange={(v) => onChange((d) => void (d.alpha = v))} />
      <Slider label="長さ" value={ls.length} min={0} max={maxLen} step={1} disabled={off} onChange={(v) => onChange((d) => void (d.length = v))} />
      <Toggle label="縦の長さを個別に設定" checked={ls.vertical.enabled} disabled={off} onChange={(v) => onChange((d) => void (d.vertical.enabled = v))} />
      {ls.vertical.enabled && <Slider label="縦の長さ" value={ls.vertical.length} min={0} max={20} step={1} disabled={off} onChange={(v) => onChange((d) => void (d.vertical.length = v))} />}
      <Slider label="太さ" value={ls.width} min={0} max={10} step={1} disabled={off} onChange={(v) => onChange((d) => void (d.width = v))} />
      <Slider label="オフセット" value={ls.offset} min={0} max={maxOff} step={1} disabled={off} onChange={(v) => onChange((d) => void (d.offset = v))} />
      <Toggle label="移動エラー" checked={ls.moveMul.enabled} disabled={off} onChange={(v) => onChange((d) => void (d.moveMul.enabled = v))} />
      {ls.moveMul.enabled && <Slider label="移動エラー倍率" value={ls.moveMul.mul} min={0} max={3} step={0.001} disabled={off} onChange={(v) => onChange((d) => void (d.moveMul.mul = v))} />}
      <Toggle label="射撃エラー" checked={ls.fireMul.enabled} disabled={off} onChange={(v) => onChange((d) => void (d.fireMul.enabled = v))} />
      {ls.fireMul.enabled && <Slider label="射撃エラー倍率" value={ls.fireMul.mul} min={0} max={3} step={0.001} disabled={off} onChange={(v) => onChange((d) => void (d.fireMul.mul = v))} />}
    </Section>
  )
}

function ColorPicker({ value, hex, onChange }: { value: number; hex: string; onChange: (color: number, hex?: string) => void }) {
  const [draft, setDraft] = useState(hex.slice(0, 6))
  useEffect(() => setDraft(hex.slice(0, 6)), [hex])
  const commit = (h: string) => {
    const v = h.replace('#', '').toUpperCase()
    if (/^[0-9A-F]{6}$/.test(v)) onChange(CUSTOM_COLOR, `${v}FF`)
  }
  return (
    <Section title="クロスヘアの色">
      <div className="flex flex-wrap gap-2 py-2">
        {CROSSHAIR_COLORS.map((c, i) => (
          <button
            key={c.hex}
            title={c.name}
            onClick={() => onChange(i)}
            className={`h-8 w-8 ring-2 ring-offset-2 ring-offset-ink-850 transition ${value === i ? 'ring-crimson' : 'ring-transparent hover:ring-ink-500'}`}
            style={{ background: c.hex }}
          />
        ))}
        <button
          title="カスタム"
          onClick={() => onChange(CUSTOM_COLOR)}
          className={`h-8 px-3 text-xs font-semibold ring-2 ring-offset-2 ring-offset-ink-850 ${value === CUSTOM_COLOR ? 'ring-crimson' : 'ring-ink-600'}`}
          style={{ background: value === CUSTOM_COLOR ? `#${hex.slice(0, 6)}` : undefined, color: value === CUSTOM_COLOR ? '#000' : undefined }}
        >
          カスタム
        </button>
      </div>
      {value === CUSTOM_COLOR && (
        <div className="flex items-center gap-2 pb-2">
          <input type="color" value={`#${hex.slice(0, 6)}`} onChange={(e) => commit(e.target.value)} className="h-9 w-12 cursor-pointer bg-transparent" />
          <span className="text-mute">#</span>
          <input value={draft} maxLength={6} onChange={(e) => setDraft(e.target.value)} onBlur={() => commit(draft)} onKeyDown={(e) => e.key === 'Enter' && commit(draft)} className={`${inputCls} w-28 font-mono uppercase`} />
        </div>
      )}
    </Section>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <div className="display mb-1 text-[11px] font-bold text-crimson">{title}</div>
      <div className="divide-y divide-ink-800">{children}</div>
    </div>
  )
}

function Slider({ label, value, min, max, step, disabled, onChange }: { label: string; value: number; min: number; max: number; step: number; disabled?: boolean; onChange: (v: number) => void }) {
  const decimals = step >= 1 ? 0 : step >= 0.1 ? 1 : 3
  const set = (raw: number) => {
    if (!Number.isFinite(raw)) return
    const v = Math.min(max, Math.max(min, raw))
    onChange(Number(v.toFixed(decimals)))
  }
  return (
    <label className={`flex items-center gap-4 py-2 ${disabled ? 'opacity-40' : ''}`}>
      <span className="w-32 shrink-0 text-sm">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} disabled={disabled} onChange={(e) => set(Number(e.target.value))} className="flex-1 accent-[#ff4655]" />
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={Number(value.toFixed(decimals))}
        disabled={disabled}
        onChange={(e) => set(Number(e.target.value))}
        className={`${inputCls} !w-20 text-right tabular-nums`}
      />
    </label>
  )
}

function Segmented({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: Array<{ id: string; label: string; disabled?: boolean }> }) {
  return (
    <div className="flex ring-1 ring-inset ring-ink-600">
      {options.map((o) => (
        <button
          key={o.id}
          disabled={o.disabled}
          onClick={() => onChange(o.id)}
          className={`px-2.5 py-1.5 transition disabled:cursor-not-allowed disabled:opacity-40 ${value === o.id ? 'bg-ink-600 text-bone' : 'text-mute hover:text-bone'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

function SavedThumb({ code }: { code: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (!ref.current) return
    try {
      drawCrosshair(ref.current, parseCrosshairCode(code), 'primary')
    } catch {
      /* ignore broken entries */
    }
  }, [code])
  return (
    <div className="h-12 w-12 shrink-0 overflow-hidden ring-1 ring-ink-600" style={{ background: BACKGROUNDS[0].css }}>
      {/* crop the centre 48px of the 128px canvas at 1:1 */}
      <canvas ref={ref} width={CANVAS} height={CANVAS} style={{ width: CANVAS, height: CANVAS, marginLeft: -40, marginTop: -40, imageRendering: 'pixelated' }} />
    </div>
  )
}
