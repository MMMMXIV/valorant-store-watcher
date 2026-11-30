import { useEffect, useMemo, useRef, useState } from 'react'
import {
  SENS_GAMES,
  convertSensitivity,
  formatSens,
  yawFromEquivalent,
  yawFromMeasurement,
  type SensGame
} from '../../../core/sensitivity/sensitivity'
import { IconTrash } from '../components/Icons'
import { Button, Card, Notice, inputCls, useToast } from '../components/ui'
import { api, errText } from '../lib/api'
import { PageHeader } from './Dashboard'

interface SensState {
  from: string
  to: string
  sens: string
  dpiFrom: string
  dpiTo: string
  customGames: SensGame[]
}

const DEFAULT_STATE: SensState = { from: 'valorant', to: 'cs2', sens: '0.4', dpiFrom: '800', dpiTo: '800', customGames: [] }

type AddMethod = 'equivalent' | 'measure' | 'yaw'

export function SensitivityPage() {
  const toast = useToast()
  const [st, setSt] = useState<SensState>(DEFAULT_STATE)
  const loaded = useRef(false)

  useEffect(() => {
    void api()
      .sensitivity.load()
      .then((saved: any) => {
        if (saved && typeof saved === 'object') {
          setSt((s) => ({
            ...s,
            ...Object.fromEntries(['from', 'to', 'sens', 'dpiFrom', 'dpiTo'].filter((k) => typeof saved[k] === 'string').map((k) => [k, saved[k]])),
            customGames: Array.isArray(saved.customGames) ? saved.customGames.filter((g: any) => g && typeof g.id === 'string' && g.yaw > 0) : []
          }))
        }
      })
      .catch(() => undefined)
      .finally(() => (loaded.current = true))
  }, [])

  useEffect(() => {
    if (!loaded.current) return
    const t = setTimeout(() => void api().sensitivity.save(st).catch(() => undefined), 400)
    return () => clearTimeout(t)
  }, [st])

  const games = useMemo(() => [...SENS_GAMES, ...st.customGames.map((g) => ({ ...g, custom: true }))], [st.customGames])
  const byId = (id: string) => games.find((g) => g.id === id) ?? SENS_GAMES[0]
  const from = byId(st.from)
  const to = byId(st.to)
  const sens = Number(st.sens)
  const dpiFrom = Number(st.dpiFrom)
  const dpiTo = Number(st.dpiTo)
  const result = convertSensitivity(from, sens, dpiFrom, to, dpiTo)
  const set = (patch: Partial<SensState>) => setSt((s) => ({ ...s, ...patch }))

  const copy = async (text: string) => {
    try {
      await api().clipboard.writeText(text)
      toast('ok', `「${text}」をコピーしました`)
    } catch (e) {
      toast('err', errText(e))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="感度コンバーター" sub="SENSITIVITY" />

      <Card title="感度を変換">
        <div className="grid items-end gap-4 lg:grid-cols-[1fr_auto_1fr]">
          <div className="space-y-3">
            <Field label="変換元のゲーム">
              <GameSelect games={games} value={st.from} onChange={(v) => set({ from: v })} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={`ゲーム内感度${from.unit ? `（${from.unit}）` : ''}`}>
                <input value={st.sens} inputMode="decimal" onChange={(e) => set({ sens: e.target.value })} className={`${inputCls} text-lg tabular-nums`} />
              </Field>
              <Field label="DPI">
                <input value={st.dpiFrom} inputMode="numeric" onChange={(e) => set({ dpiFrom: e.target.value })} className={`${inputCls} text-lg tabular-nums`} />
              </Field>
            </div>
          </div>
          <div className="flex justify-center pb-1">
            <Button
              variant="outline"
              title="入れ替え"
              onClick={() => set({ from: st.to, to: st.from, dpiFrom: st.dpiTo, dpiTo: st.dpiFrom, sens: result ? formatSens(result.sens, 4) : st.sens })}
            >
              ⇄
            </Button>
          </div>
          <div className="space-y-3">
            <Field label="変換先のゲーム">
              <GameSelect games={games} value={st.to} onChange={(v) => set({ to: v })} />
            </Field>
            <Field label="DPI（変換先）">
              <input value={st.dpiTo} inputMode="numeric" onChange={(e) => set({ dpiTo: e.target.value })} className={`${inputCls} text-lg tabular-nums`} />
            </Field>
          </div>
        </div>

        <div className="mt-6 grid gap-4 border-t border-ink-700 pt-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <div className="clip-corner border border-crimson/40 bg-crimson/10 px-5 py-4">
            <div className="text-xs text-mute">{to.name} での感度</div>
            <div className="mt-1 flex items-end gap-3">
              <span className="text-4xl font-black tabular-nums text-bone">{result ? formatSens(result.rounded, to.decimals) : '—'}</span>
              {to.unit && result && <span className="pb-1 text-lg text-mute">{to.unit}</span>}
              {result && (
                <Button variant="ghost" className="mb-1 !px-2 !py-1 text-xs" onClick={() => void copy(formatSens(result.rounded, to.decimals))}>
                  コピー
                </Button>
              )}
            </div>
            {to.note && <div className="mt-1 text-[11px] text-mute">{to.note}</div>}
          </div>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
            <Detail label="正確な値" value={result ? formatSens(result.sens, 6) : '—'} />
            <Detail label="cm/360°" value={result ? `${result.cm360.toFixed(2)} cm` : '—'} />
            <Detail label="in/360°" value={result ? `${result.in360.toFixed(2)} in` : '—'} />
            <Detail label="eDPI（変換元 → 先）" value={result ? `${formatSens(result.edpiFrom, 1)} → ${formatSens(result.edpiTo, 1)}` : '—'} />
          </dl>
        </div>
        {!result && <p className="mt-3 text-xs text-crimson">感度とDPIには0より大きい数字を入れてください。</p>}
      </Card>

      <Card title={`すべてのゲームでの同じ感度（${from.name} ${st.sens || '—'} / ${st.dpiFrom || '—'} DPI 基準・DPIは変換先の値）`}>
        {!result ? (
          <p className="text-sm text-mute">上で感度とDPIを入れると、一覧で表示されます。</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-mute">
              <tr className="border-b border-ink-700">
                <th className="py-2 font-semibold">ゲーム</th>
                <th className="py-2 text-right font-semibold">感度</th>
                <th className="py-2 text-right font-semibold">eDPI</th>
                <th className="w-20" />
              </tr>
            </thead>
            <tbody>
              {games.map((g) => {
                const r = convertSensitivity(from, sens, dpiFrom, g, dpiTo)
                if (!r) return null
                const v = formatSens(r.rounded, g.decimals)
                return (
                  <tr key={g.id} className={`border-b border-ink-800 ${g.id === to.id ? 'bg-crimson/5' : ''}`}>
                    <td className="py-2">
                      <button className="text-left hover:text-crimson" onClick={() => set({ to: g.id })}>
                        {g.name}
                      </button>
                      {g.custom && <span className="ml-2 text-[10px] text-teal">カスタム</span>}
                    </td>
                    <td className="py-2 text-right font-semibold tabular-nums">
                      {v}
                      {g.unit ?? ''}
                    </td>
                    <td className="py-2 text-right tabular-nums text-mute">{formatSens(r.edpiTo, 1)}</td>
                    <td className="py-2 text-right">
                      <button className="text-xs text-mute hover:text-bone" onClick={() => void copy(v)}>
                        コピー
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </Card>

      <CustomGames
        games={games}
        custom={st.customGames}
        onAdd={(g) => {
          set({ customGames: [...st.customGames, g], to: g.id })
          toast('ok', `「${g.name}」を追加しました`)
        }}
        onRemove={(id) => set({ customGames: st.customGames.filter((g) => g.id !== id), from: st.from === id ? 'valorant' : st.from, to: st.to === id ? 'cs2' : st.to })}
      />

      <Notice tone="mute" title="変換のしくみ">
        マウスを動かして<b>1回転（360°）するのに必要な距離</b>が同じになるように計算します。視野角（FOV）や画面比、ゲームごとの動きの違いで、同じ距離でも感覚が少し変わることがあります。
        スコープ／ADS中の感度は各ゲームの別設定なので、ここでは通常（腰だめ）の感度だけを変換します。
      </Notice>
    </div>
  )
}

function CustomGames({ games, custom, onAdd, onRemove }: { games: SensGame[]; custom: SensGame[]; onAdd: (g: SensGame) => void; onRemove: (id: string) => void }) {
  const [name, setName] = useState('')
  const [method, setMethod] = useState<AddMethod>('equivalent')
  const [a, setA] = useState('') // sens in the new game
  const [refGame, setRefGame] = useState('valorant')
  const [refSens, setRefSens] = useState('')
  const [dpi, setDpi] = useState('800')
  const [cm, setCm] = useState('')
  const [yawText, setYawText] = useState('')

  const ref = games.find((g) => g.id === refGame) ?? SENS_GAMES[0]
  const yaw =
    method === 'equivalent' ? yawFromEquivalent(Number(a), ref, Number(refSens)) : method === 'measure' ? yawFromMeasurement(Number(a), Number(dpi), Number(cm)) : Number(yawText) > 0 ? Number(yawText) : null
  const ok = name.trim().length > 0 && yaw !== null && Number.isFinite(yaw)

  const add = () => {
    if (!ok || yaw === null) return
    onAdd({ id: `custom-${Date.now().toString(36)}`, name: name.trim().slice(0, 60), yaw, decimals: 3, custom: true })
    setName('')
    setA('')
    setRefSens('')
    setCm('')
    setYawText('')
  }

  return (
    <Card title={`一覧にないゲームを追加（${custom.length}）`}>
      <p className="mb-4 text-xs leading-relaxed text-mute">
        どんなゲームでも、次のどれか1つが分かれば登録できます。登録したゲームは変換元・変換先・一覧のすべてで使えます。
      </p>
      <div className="mb-4 flex flex-wrap gap-1">
        {(
          [
            ['equivalent', '同じ感覚になる感度から'],
            ['measure', '1回転の距離を測って'],
            ['yaw', '係数（yaw）を直接']
          ] as const
        ).map(([id, label]) => (
          <button key={id} onClick={() => setMethod(id)} className={`px-3 py-1.5 text-xs font-semibold ${method === id ? 'bg-crimson text-white' : 'text-mute ring-1 ring-inset ring-ink-600 hover:text-bone'}`}>
            {label}
          </button>
        ))}
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <Field label="ゲーム名">
          <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="例: My Favorite FPS" className={inputCls} />
        </Field>
        <div />
        {method === 'equivalent' && (
          <>
            <Field label="そのゲームの感度">
              <input value={a} inputMode="decimal" onChange={(e) => setA(e.target.value)} placeholder="例: 1.2" className={inputCls} />
            </Field>
            <Field label="＝ 同じ振り向きになる別ゲームの感度">
              <div className="flex gap-2">
                <GameSelect games={games} value={refGame} onChange={setRefGame} />
                <input value={refSens} inputMode="decimal" onChange={(e) => setRefSens(e.target.value)} placeholder="例: 0.4" className={`${inputCls} !w-28`} />
              </div>
            </Field>
            <p className="text-[11px] text-mute md:col-span-2">ネットの変換表や、ゲーム内の説明（「CSの感度×◯倍」など）で同じ感覚の値が分かる場合に使います。DPIは同じ前提です。</p>
          </>
        )}
        {method === 'measure' && (
          <>
            <Field label="そのゲームの感度">
              <input value={a} inputMode="decimal" onChange={(e) => setA(e.target.value)} placeholder="例: 1" className={inputCls} />
            </Field>
            <Field label="DPI">
              <input value={dpi} inputMode="numeric" onChange={(e) => setDpi(e.target.value)} className={inputCls} />
            </Field>
            <Field label="1回転（360°）に動かした距離（cm）">
              <input value={cm} inputMode="decimal" onChange={(e) => setCm(e.target.value)} placeholder="例: 46.2" className={inputCls} />
            </Field>
            <p className="self-end text-[11px] text-mute">
              目印に照準を合わせ、定規の上でマウスをゆっくり動かして、ちょうど1回転した距離を測ります。距離が長いほど正確になります（数回転して割るのがおすすめ）。
            </p>
          </>
        )}
        {method === 'yaw' && (
          <>
            <Field label="係数 yaw（感度1・1カウントあたりの回転角度）">
              <input value={yawText} inputMode="decimal" onChange={(e) => setYawText(e.target.value)} placeholder="例: 0.022" className={inputCls} />
            </Field>
            <p className="self-end text-[11px] text-mute">Source系ゲームなら 0.022、VALORANTは 0.07 のように、ゲームごとに決まった値です。</p>
          </>
        )}
      </div>
      <div className="mt-4 flex items-center gap-4">
        <Button disabled={!ok} onClick={add}>
          追加
        </Button>
        {yaw !== null && Number.isFinite(yaw) && <span className="text-xs text-mute">算出された係数: {formatSens(yaw, 6)}</span>}
      </div>

      {custom.length > 0 && (
        <ul className="mt-5 divide-y divide-ink-700 border-t border-ink-700">
          {custom.map((g) => (
            <li key={g.id} className="flex items-center gap-3 py-2 text-sm">
              <span className="flex-1 font-semibold">{g.name}</span>
              <span className="text-xs tabular-nums text-mute">yaw {formatSens(g.yaw, 6)}</span>
              <button className="p-1 text-mute hover:text-crimson" title="削除" onClick={() => onRemove(g.id)}>
                <IconTrash />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function GameSelect({ games, value, onChange }: { games: SensGame[]; value: string; onChange: (v: string) => void }) {
  const builtIn = games.filter((g) => !g.custom)
  const custom = games.filter((g) => g.custom)
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className={`${inputCls} cursor-pointer`}>
      {builtIn.map((g) => (
        <option key={g.id} value={g.id}>
          {g.name}
        </option>
      ))}
      {custom.length > 0 && (
        <optgroup label="カスタム">
          {custom.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </optgroup>
      )}
    </select>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold text-mute">{label}</span>
      {children}
    </label>
  )
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-b border-ink-800 pb-2">
      <dt className="text-xs text-mute">{label}</dt>
      <dd className="font-semibold tabular-nums">{value}</dd>
    </div>
  )
}
