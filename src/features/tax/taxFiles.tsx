// Excel and PDF of the Tax year page, for the accountant. Loaded only when used (large libraries).
import { Document, Link as PdfLink, Page, StyleSheet, Text, View, pdf } from '@react-pdf/renderer'
import writeXlsxFile from 'write-excel-file/browser'
import type { Cell, Sheet } from 'write-excel-file/browser'
import { TAX_LINKS, type Emp201Month, type LsLine, type WearResult } from '../../lib/calc/tax'
import { formatDate, formatZar as fmtZar } from '../../lib/format'
import type { DictKey, Lang } from '../../lib/i18n'

type T = (k: DictKey, vars?: Record<string, string | number>) => string
type W = (word: string) => string

export interface TaxAssetLine { name: string; kind: string; bought_on: string; cost: number; method: string; years: number | null; r: WearResult }
export interface TaxFileData {
  farmName: string
  year: { from: string; to: string; label: string }
  openDate: string
  livestock: LsLine[]
  assets: TaxAssetLine[]
  emp: Emp201Month[]
  paysSdl: boolean
}

const fixSpaces = (x: string) => x.replace(/ /g, ' ')
const zar = (n: number | null | undefined, lang: Lang) => fixSpaces(fmtZar(n, lang))
const bold = (value: string): Cell => ({ value, fontWeight: 'bold' })
const money = (n: number | null | undefined): Cell => (n == null ? null : { value: Number(n), type: Number, format: '#,##0.00' })
const count = (n: number | null | undefined): Cell => (n == null ? null : { value: Number(n), type: Number, format: '#,##0' })
const date = (d: string | null | undefined): Cell => (d ? { value: new Date(`${d.slice(0, 10)}T00:00:00Z`), type: Date, format: 'yyyy-mm-dd' } : null)

function sheet(name: string, header: string[], rows: Cell[][]): Sheet<never> {
  return { sheet: name.slice(0, 31), data: [header.map(bold), ...rows], stickyRowsCount: 1, columns: header.map((h, i) => ({ width: i === 0 ? 34 : Math.max(14, Math.min(40, h.length + 4)) })) }
}

/** Totals shown at the top of both files. */
export function taxTotals(d: TaxFileData) {
  const startValue = d.livestock.reduce((s, l) => s + (l.open ?? 0) * l.value, 0)
  const endValue = d.livestock.reduce((s, l) => s + (l.close ?? 0) * l.value, 0)
  const wear = d.assets.reduce((s, a) => s + a.r.allowance, 0)
  const emp = d.emp.reduce((s, m) => s + m.total, 0)
  return { startValue, endValue, change: endValue - startValue, wear, emp }
}

const methodLabel = (t: T, m: string) => t(`tax_m_${m}` as DictKey)

export async function taxExcelBlob(d: TaxFileData, t: T, w: W): Promise<Blob> {
  const tot = taxTotals(d)
  const sheets: Sheet<never>[] = [
    sheet(t('exp_summary'), [t('description'), t('amount')], [
      [t('exp_farm'), d.farmName],
      [t('tax_year'), `${d.year.label} (${d.year.from} – ${d.year.to})`],
      [`${t('tax_lsTitle')}: ${t('tax_colStartValue')}`, money(tot.startValue)],
      [`${t('tax_lsTitle')}: ${t('tax_colEndValue')}`, money(tot.endValue)],
      [t('tax_sumLivestock'), money(tot.change)],
      [t('tax_sumWear'), money(tot.wear)],
      [t('tax_sumPaye'), money(tot.emp)],
      [t('tax_dlNote'), null],
    ]),
    sheet(t('tax_sheetLivestock'), [t('tax_lsClass'), t('tax_colSpecies'), `${t('tax_lsOpening')} ${d.openDate}`, `${t('tax_lsClosing')} ${d.year.to}`, t('tax_lsValue'), t('tax_colStartValue'), t('tax_colEndValue'), t('notes')],
      d.livestock.map((l) => [w(l.cls), w(l.species), count(l.open), count(l.close), money(l.value), money((l.open ?? 0) * l.value), money((l.close ?? 0) * l.value), l.closeFromGroups ? t('tax_dlFromGroups') : null])),
    sheet(t('tax_sheetEquipment'), [t('tax_eqName'), t('tax_eqKind'), t('tax_eqBought'), t('tax_eqCost'), t('tax_eqMethod'), t('tax_eqYears'), t('tax_colStartLeft'), t('tax_eqThisYear'), t('tax_eqLeft'), t('tax_colSold')],
      d.assets.map((a) => [a.name, t(`tax_kind_${a.kind}` as DictKey), date(a.bought_on), money(a.cost), methodLabel(t, a.method), count(a.years), money(a.r.opening), money(a.r.allowance), money(a.r.closing),
        a.r.sold && a.r.soldFor != null ? t('tax_eqSoldNote', { price: fixSpaces(fmtZar(a.r.soldFor)), diff: fixSpaces(fmtZar(a.r.recoupment)) }) : null])),
    sheet('EMP201', [t('tax_empMonth'), t('tax_colGross'), t('tax_empPaye'), t('tax_empUif'), ...(d.paysSdl ? [t('tax_empSdl')] : []), t('tax_empTotal'), t('tax_empDue')],
      d.emp.map((m) => [m.month, money(m.gross), money(m.paye), money(m.uif), ...(d.paysSdl ? [money(m.sdl)] : []), money(m.total), date(m.due)])),
    sheet(t('tax_sheetLinks'), [t('description'), 'Link'], TAX_LINKS.map((l) => [t(`tax_link_${l.id}` as DictKey), l.url])),
  ]
  return writeXlsxFile(sheets).toBlob()
}

const s = StyleSheet.create({
  page: { padding: 36, fontSize: 9, fontFamily: 'Helvetica', color: '#1d2a1f' },
  h1: { fontSize: 18, fontFamily: 'Helvetica-Bold' },
  sub: { color: '#555', marginBottom: 10 },
  h2: { fontSize: 12, fontFamily: 'Helvetica-Bold', marginTop: 14, marginBottom: 4 },
  row: { flexDirection: 'row', borderBottom: '0.5pt solid #ddd', paddingVertical: 3 },
  head: { flexDirection: 'row', borderBottom: '1pt solid #999', paddingVertical: 3, fontFamily: 'Helvetica-Bold' },
  strong: { fontFamily: 'Helvetica-Bold' },
  note: { fontSize: 8, color: '#666', marginTop: 4 },
  link: { color: '#1a5e34', marginBottom: 3 },
  foot: { position: 'absolute', bottom: 20, left: 36, right: 36, textAlign: 'center', color: '#666', fontSize: 8 },
})

/** A simple table: first column wide, the rest right-aligned. */
function Table({ head, rows, widths, total }: { head: string[]; rows: string[][]; widths: number[]; total?: boolean }) {
  const cell = (v: string, i: number, bold?: boolean) => (
    <Text key={i} style={[{ width: `${widths[i]}%`, textAlign: i === 0 ? 'left' : 'right', paddingRight: 3 }, bold ? s.strong : {}]}>{v}</Text>
  )
  return (
    <View>
      <View style={s.head}>{head.map((h, i) => cell(h, i))}</View>
      {rows.map((r, j) => <View key={j} style={s.row} wrap={false}>{r.map((v, i) => cell(v, i, total && j === rows.length - 1))}</View>)}
    </View>
  )
}

function TaxPdf({ d, t, w, lang }: { d: TaxFileData; t: T; w: W; lang: Lang }) {
  const tot = taxTotals(d)
  const n = (v: number | null) => (v == null ? '–' : String(v))
  const ls = d.livestock.filter((l) => l.open != null || l.close != null)
  return (
    <Document title={`${d.farmName} – ${t('tax_title')} ${d.year.label}`}>
      <Page size="A4" style={s.page}>
        <Text style={s.h1}>{d.farmName}</Text>
        <Text style={s.sub}>{t('tax_title')} {d.year.label} · {formatDate(d.year.from, lang)} – {formatDate(d.year.to, lang)}</Text>

        <Text style={s.h2}>{t('tax_summary')}</Text>
        <Table widths={[70, 30]} head={[t('description'), t('amount')]} rows={[
          [t('tax_sumLivestock'), zar(tot.change, lang)],
          [t('tax_sumWear'), zar(tot.wear, lang)],
          [t('tax_sumPaye'), zar(tot.emp, lang)],
        ]} />

        <Text style={s.h2}>{t('tax_lsTitle')}</Text>
        {ls.length === 0 ? <Text>–</Text> : (
          <Table total widths={[28, 12, 12, 12, 18, 18]}
            head={[t('tax_lsClass'), formatDate(d.openDate, lang), formatDate(d.year.to, lang), t('tax_lsValue'), t('tax_colStartValue'), t('tax_colEndValue')]}
            rows={[
              ...ls.map((l) => [`${w(l.cls)} (${w(l.species)})${l.closeFromGroups ? ' *' : ''}`, n(l.open), n(l.close), zar(l.value, lang), zar((l.open ?? 0) * l.value, lang), zar((l.close ?? 0) * l.value, lang)]),
              [t('tax_lsTotal'), '', '', '', zar(tot.startValue, lang), zar(tot.endValue, lang)],
            ]} />
        )}
        {ls.some((l) => l.closeFromGroups) && <Text style={s.note}>* {t('tax_dlFromGroups')}</Text>}
        <Text style={s.note}>{t('tax_lsStdNote')}</Text>

        <Text style={s.h2}>{t('tax_eqTitle')}</Text>
        {d.assets.length === 0 ? <Text>–</Text> : (
          <Table total widths={[30, 13, 15, 14, 14, 14]}
            head={[t('tax_eqName'), t('tax_eqBought'), t('tax_colPrice'), t('tax_colStartLeft'), t('tax_eqThisYear'), t('tax_eqLeft')]}
            rows={[
              ...d.assets.map((a) => [`${a.name}${a.r.sold ? ` (${t('tax_colSold')})` : ''}`, formatDate(a.bought_on, lang), zar(a.cost, lang), zar(a.r.opening, lang), zar(a.r.allowance, lang), zar(a.r.closing, lang)]),
              [t('tax_eqTotal'), '', '', '', zar(tot.wear, lang), ''],
            ]} />
        )}
        {d.assets.filter((a) => a.r.sold && a.r.soldFor != null).map((a, i) => (
          <Text key={i} style={s.note}>{a.name}: {t('tax_eqSoldNote', { price: zar(a.r.soldFor, lang), diff: zar(a.r.recoupment, lang) })}</Text>
        ))}

        <Text style={s.h2}>{t('tax_empTitle')}</Text>
        {d.emp.length === 0 ? <Text>{t('tax_empNone')}</Text> : (
          <Table total widths={d.paysSdl ? [22, 16, 15, 15, 15, 17] : [26, 18, 18, 18, 20]}
            head={[t('tax_empMonth'), t('tax_empDue'), t('tax_empPaye'), t('tax_empUif'), ...(d.paysSdl ? [t('tax_empSdl')] : []), t('tax_empTotal')]}
            rows={[
              ...d.emp.map((m) => [m.month, formatDate(m.due, lang), zar(m.paye, lang), zar(m.uif, lang), ...(d.paysSdl ? [zar(m.sdl, lang)] : []), zar(m.total, lang)]),
              [t('tax_empYear'), '', zar(d.emp.reduce((x, m) => x + m.paye, 0), lang), zar(d.emp.reduce((x, m) => x + m.uif, 0), lang), ...(d.paysSdl ? [zar(d.emp.reduce((x, m) => x + m.sdl, 0), lang)] : []), zar(tot.emp, lang)],
            ]} />
        )}

        <Text style={s.h2}>{t('tax_linksTitle')}</Text>
        {TAX_LINKS.map((l) => (
          <View key={l.id} wrap={false}>
            <PdfLink src={l.url} style={s.link}>{t(`tax_link_${l.id}` as DictKey)}: {l.url}</PdfLink>
          </View>
        ))}

        <Text style={s.note}>{t('tax_dlNote')}</Text>
        <Text style={s.foot} fixed>FarmPlans · {formatDate(new Date().toISOString().slice(0, 10), lang)}</Text>
      </Page>
    </Document>
  )
}

export function taxPdfBlob(d: TaxFileData, t: T, w: W, lang: Lang): Promise<Blob> {
  return pdf(<TaxPdf d={d} t={t} w={w} lang={lang} />).toBlob()
}
