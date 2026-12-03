// Payslips for one pay run, one page each: employer, employee, period, rate and units, pay, deductions, pay out,
// and the farm's UIF share. Loaded only when the owner taps Payslips (the PDF library is large).
import { Document, Page, StyleSheet, Text, View, pdf } from '@react-pdf/renderer'
import { formatDate, formatNumber as fmtNumber, formatZar as fmtZar } from '../../lib/format'
import type { DictKey, Lang } from '../../lib/i18n'
import type { PayLine, PayRun } from '../../lib/payroll'

const fixSpaces = (x: string) => x.replace(/ /g, ' ')
type T = (k: DictKey, vars?: Record<string, string | number>) => string

const green = '#14532d'
const s = StyleSheet.create({
  page: { padding: 40, fontSize: 10, fontFamily: 'Helvetica', color: '#111' },
  head: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 18 },
  title: { fontSize: 18, fontFamily: 'Helvetica-Bold', color: green },
  label: { fontSize: 8, color: '#555', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 3 },
  box: { padding: 10, backgroundColor: '#f2f5ef', borderRadius: 4, marginBottom: 12, flexDirection: 'row', justifyContent: 'space-between' },
  bold: { fontFamily: 'Helvetica-Bold' },
  section: { marginTop: 10, fontFamily: 'Helvetica-Bold', color: green, borderBottomWidth: 1, borderBottomColor: green, paddingBottom: 3, marginBottom: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3, borderBottomWidth: 0.5, borderBottomColor: '#ddd' },
  net: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12, padding: 10, backgroundColor: green, color: '#fff', fontFamily: 'Helvetica-Bold', fontSize: 13, borderRadius: 4 },
  foot: { position: 'absolute', bottom: 28, left: 40, right: 40, textAlign: 'center', color: '#666', fontSize: 8 },
})

export interface SlipPerson { id: string; full_name: string; job_title: string | null; id_number: string | null }
export interface Employer { name: string; address: string | null; phone: string | null }

function Row({ a, b, bold }: { a: string; b: string; bold?: boolean }) {
  return <View style={s.row}><Text style={bold ? s.bold : {}}>{a}</Text><Text style={bold ? s.bold : {}}>{b}</Text></View>
}

function Slips({ run, lines, people, employer, t, lang }: { run: PayRun; lines: PayLine[]; people: Map<string, SlipPerson>; employer: Employer; t: T; lang: Lang }) {
  const z = (n: number) => fixSpaces(fmtZar(n, lang))
  const period = `${formatDate(run.period_start, lang)} – ${formatDate(run.period_end, lang)}`
  return (
    <Document title={`${t('pay_slipTitle')} ${run.period_start}`}>
      {lines.map((l) => {
        const p = people.get(l.staff_id)
        return (
          <Page key={l.id} size="A4" style={s.page}>
            <View style={s.head}>
              <View>
                <Text style={s.label}>{t('pay_employer')}</Text>
                <Text style={s.bold}>{employer.name}</Text>
                {employer.address ? <Text>{employer.address}</Text> : null}
                {employer.phone ? <Text>{employer.phone}</Text> : null}
              </View>
              <Text style={s.title}>{t('pay_slipTitle')}</Text>
            </View>
            <View style={s.box}>
              <View>
                <Text style={s.label}>{t('pay_employee')}</Text>
                <Text style={s.bold}>{p?.full_name ?? '–'}</Text>
                {p?.job_title ? <Text>{t('pay_jobTitle')}: {p.job_title}</Text> : null}
                {p?.id_number ? <Text>ID: {p.id_number}</Text> : null}
              </View>
              <View>
                <Text style={s.label}>{t('pay_period')}</Text>
                <Text>{period}</Text>
                <Text style={[s.label, { marginTop: 6 }]}>{t('pay_date')}</Text>
                <Text>{formatDate(run.pay_date, lang)}</Text>
              </View>
            </View>
            <Text style={s.section}>{t('pay_gross')}</Text>
            <Row a={`${t('pay_basic')} (${t(`pay_units_${l.pay_basis}` as DictKey)}: ${fixSpaces(fmtNumber(Number(l.units), 2, lang))} × ${z(Number(l.rate))})`} b={z(Number(l.basic))} />
            {Number(l.overtime) ? <Row a={t('pay_overtime').replace(' (R)', '')} b={z(Number(l.overtime))} /> : null}
            {Number(l.bonus) ? <Row a={t('pay_bonus').replace(' (R)', '')} b={z(Number(l.bonus))} /> : null}
            <Row a={t('pay_gross')} b={z(Number(l.gross))} bold />
            <Text style={s.section}>{t('pay_deductions').replace(' (R)', '')}</Text>
            <Row a={t('pay_uifWorker')} b={z(Number(l.uif_employee))} />
            {Number(l.paye) ? <Row a={t('pay_paye').replace(' (R)', '')} b={z(Number(l.paye))} /> : null}
            {Number(l.deductions) ? <Row a={l.deduction_note || t('pay_deductions').replace(' (R)', '')} b={z(Number(l.deductions))} /> : null}
            <View style={s.net}><Text>{t('pay_net')}</Text><Text>{z(Number(l.net))}</Text></View>
            <Text style={{ marginTop: 14, color: '#555' }}>{t('pay_uifFarm')}: {z(Number(l.uif_employer))}</Text>
            <Text style={s.foot}>{t('pay_ytdNote')}</Text>
          </Page>
        )
      })}
    </Document>
  )
}

export function payslipsBlob(args: { run: PayRun; lines: PayLine[]; people: Map<string, SlipPerson>; employer: Employer; t: T; lang: Lang }): Promise<Blob> {
  return pdf(<Slips {...args} />).toBlob()
}
