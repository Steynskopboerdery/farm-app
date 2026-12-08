import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ErrorText, Loading } from '../../components/ui'
import { DateInput } from '../../components/DateInput'
import { useFarm, useFarmId } from '../../farm/FarmProvider'
import { todayIso } from '../../lib/calc/dates'
import { stockOnHand } from '../../lib/calc/reports'
import { stockTakeLines } from '../../lib/calc/storeTotals'
import { formatNumber } from '../../lib/format'
import { useI18n, type DictKey } from '../../lib/i18n'
import { STORE_CATEGORIES, useInventory } from '../../lib/inventory'
import { supabase } from '../../lib/supabase'

/** Count the store: type what is really there, and the app books the differences. Route: /inventory/stock-take */
export function StockTakePage() {
  const { t, lang } = useI18n()
  const { isOwner } = useFarm()
  const farmId = useFarmId()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const inv = useInventory()
  const [date, setDate] = useState(todayIso())
  const [counts, setCounts] = useState<Record<string, string>>({})
  const [checking, setChecking] = useState(false)

  const stock = stockOnHand(inv.data?.movements ?? [])
  const items = inv.data?.items ?? []
  const lines = stockTakeLines(stock, counts)
  const changes = lines.filter((l) => l.diff !== 0)
  const byId = new Map(items.map((i) => [i.id, i]))

  const save = useMutation({
    mutationFn: async () => {
      if (!changes.length) return
      const { error } = await supabase.from('inventory_movements').insert(changes.map((l) => ({
        farm_id: farmId, item_id: l.itemId, date, quantity: l.diff, stock_take: true,
        notes: t('st_note').replace('{counted}', formatNumber(l.counted, 1, lang)).replace('{app}', formatNumber(l.inApp, 1, lang)),
      })))
      if (error) throw error
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['inventory'] }); navigate('/inventory') },
  })

  if (inv.isLoading) return <Loading />
  if (!isOwner) return <div className="page"><p className="muted">{t('st_ownersOnly')}</p></div>
  return (
    <div className="page stack">
      <Link to="/inventory" className="back">‹ {t('inventoryTitle')}</Link>
      <h1>{t('st_title')}</h1>
      <p className="muted">{t('st_intro')}</p>
      <label>{t('date')}<DateInput value={date} onChange={(e) => setDate(e.target.value)} /></label>
      {!checking ? (
        <>
          {STORE_CATEGORIES.map((cat) => {
            const list = items.filter((i) => i.category === cat)
            if (!list.length) return null
            return (
              <section key={cat} className="card">
                <h2>{t(`cat_${cat}` as DictKey)}</h2>
                <ul className="list">
                  {list.map((i) => (
                    <li key={i.id} className="row count-row">
                      <div className="grow"><strong>{i.name}</strong><div className="small muted">{t('st_inApp')}: {formatNumber(stock.get(i.id) ?? 0, 1, lang)} {i.unit}</div></div>
                      <label className="count-box"><span className="sr-only">{t('st_counted')} {i.name}</span>
                        <input inputMode="decimal" placeholder={t('st_countPh')} value={counts[i.id] ?? ''} onChange={(e) => setCounts({ ...counts, [i.id]: e.target.value })} />
                        <span className="small muted">{i.unit}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
          {items.length === 0 && <p className="muted">{t('noItems')}</p>}
          <button className="btn primary" disabled={!lines.length} onClick={() => setChecking(true)}>{t('st_check').replace('{n}', String(lines.length))}</button>
        </>
      ) : (
        <section className="card stack">
          <h2>{t('st_differences')}</h2>
          {changes.length === 0 ? <p>✓ {t('st_allMatch')}</p> : (
            <ul className="list">
              {changes.map((l) => {
                const it = byId.get(l.itemId)!
                return (
                  <li key={l.itemId} className="row">
                    <div className="grow"><strong>{it.name}</strong><div className="small muted">{t('st_inApp')} {formatNumber(l.inApp, 1, lang)} → {t('st_counted')} {formatNumber(l.counted, 1, lang)}</div></div>
                    <strong className={l.diff < 0 ? 'warn-text' : ''}>{l.diff > 0 ? '+' : ''}{formatNumber(l.diff, 1, lang)} {it.unit}</strong>
                  </li>
                )
              })}
            </ul>
          )}
          <p className="tiny muted">{t('st_howBooked')}</p>
          <div className="btn-row">
            <button className="btn" onClick={() => setChecking(false)}>{t('st_back')}</button>
            <button className="btn primary" disabled={save.isPending} onClick={() => changes.length ? save.mutate() : navigate('/inventory')}>{changes.length ? t('st_save') : t('st_done')}</button>
          </div>
          <ErrorText error={save.error} />
        </section>
      )}
    </div>
  )
}
