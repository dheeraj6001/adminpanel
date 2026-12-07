// A4 print layout for one invoice. Rendered into <body> (outside #root) and
// invisible on screen; the print styles in index.css hide the app and show only
// this sheet, so window.print() gives a clean one-page (or more) A4 invoice.
import { createPortal } from 'react-dom'

import { fmtDate } from '../lib/format'

const fmt = (n, currency) => {
  try {
    return Number(n || 0).toLocaleString(currency === 'INR' ? 'en-IN' : undefined, { style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: 2 })
  } catch {
    return Number(n || 0).toFixed(2)
  }
}
const num = (n) => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 4 })

// Amount in words. INR uses the Indian system (lakh, crore); others use million / billion.
const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen']
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']
function below1000(n) {
  const h = Math.floor(n / 100)
  const r = n % 100
  const rest = r < 20 ? ONES[r] : `${TENS[Math.floor(r / 10)]}${r % 10 ? ' ' + ONES[r % 10] : ''}`
  return [h ? `${ONES[h]} Hundred` : '', rest].filter(Boolean).join(' ')
}
function words(n, indian) {
  if (n === 0) return 'Zero'
  const parts = []
  const scales = indian
    ? [[1e7, 'Crore'], [1e5, 'Lakh'], [1e3, 'Thousand']]
    : [[1e9, 'Billion'], [1e6, 'Million'], [1e3, 'Thousand']]
  for (const [size, name] of scales) {
    const q = Math.floor(n / size)
    if (q) parts.push(`${q >= 1000 ? words(q, indian) : below1000(q)} ${name}`)
    n %= size
  }
  if (n) parts.push(below1000(n))
  return parts.join(' ')
}
const UNITS = { INR: ['Rupees', 'Paise'], USD: ['Dollars', 'Cents'], EUR: ['Euros', 'Cents'], GBP: ['Pounds', 'Pence'], AED: ['Dirhams', 'Fils'], SGD: ['Dollars', 'Cents'], AUD: ['Dollars', 'Cents'], CAD: ['Dollars', 'Cents'] }
function amountInWords(amount, currency = 'INR') {
  const [major, minor] = UNITS[currency] || ['', '']
  const total = Math.round(Math.abs(Number(amount) || 0) * 100)
  const whole = Math.floor(total / 100)
  const cents = total % 100
  const indian = currency === 'INR'
  return `${major} ${words(whole, indian)}${cents ? ` and ${words(cents, indian)} ${minor}` : ''} Only`.trim()
}

const STAMP = { paid: 'PAID', void: 'VOID', draft: 'DRAFT' }

export default function InvoicePrint({ invoice: inv, settings, profile }) {
  if (!inv) return null
  const c = inv.currency || 'INR'
  const taxLabel = settings?.tax_label || 'Tax'
  const taxIdLabel = taxLabel.toUpperCase() === 'GST' ? 'GSTIN' : `${taxLabel} no.`
  const hasTax = (inv.tax_total || 0) > 0
  const seller = profile?.site_title || [profile?.firstname, profile?.lastname].filter(Boolean).join(' ') || 'Your institute'
  const sellerLines = [profile?.address, profile?.city].filter(Boolean).join(', ')
  const contact = [profile?.mobile && `Ph: ${profile.mobile}`, profile?.email].filter(Boolean).join('  ·  ')
  const cust = inv.customer || {}
  const stamp = STAMP[inv.status]
  const payments = inv.payments || []
  const status = inv.display_status || inv.status

  return createPortal(
    <div className="inv-print" aria-hidden="true">
      <div className="inv-sheet">
        {stamp && <div className={`inv-stamp inv-stamp-${inv.status}`}>{stamp}</div>}

        <header className="inv-head">
          <div className="inv-seller">
            {profile?.logo && <img src={profile.logo} alt="" className="inv-logo" />}
            <div>
              <div className="inv-seller-name">{seller}</div>
              {sellerLines && <div>{sellerLines}</div>}
              {contact && <div>{contact}</div>}
              {settings?.tax_id && <div><b>{taxIdLabel}:</b> {settings.tax_id}</div>}
            </div>
          </div>
          <div className="inv-title">
            <h1>{hasTax ? 'TAX INVOICE' : 'INVOICE'}</h1>
            <table className="inv-meta">
              <tbody>
                <tr><th>Invoice no.</th><td>{inv.invoice_no}</td></tr>
                <tr><th>Invoice date</th><td>{fmtDate(inv.issue_date)}</td></tr>
                {inv.due_date && <tr><th>Due date</th><td>{fmtDate(inv.due_date)}</td></tr>}
                <tr><th>Status</th><td className="inv-cap">{status}</td></tr>
              </tbody>
            </table>
          </div>
        </header>

        <section className="inv-parties">
          <div className="inv-box">
            <div className="inv-label">Bill to</div>
            <div className="inv-strong">{cust.name || '—'}</div>
            {cust.address && <div className="inv-pre">{cust.address}</div>}
            {cust.phone && <div>Ph: {cust.phone}</div>}
            {cust.email && <div>{cust.email}</div>}
            {cust.tax_id && <div><b>{taxIdLabel}:</b> {cust.tax_id}</div>}
          </div>
          <div className="inv-box inv-due">
            <div className="inv-label">{inv.status === 'paid' ? 'Amount paid' : 'Balance due'}</div>
            <div className="inv-big">{fmt(inv.status === 'paid' ? inv.total : inv.balance ?? inv.total, c)}</div>
            {inv.due_date && inv.status !== 'paid' && inv.status !== 'void' && <div>Due by {fmtDate(inv.due_date)}</div>}
          </div>
        </section>

        <table className="inv-items">
          <thead>
            <tr>
              <th className="inv-n">#</th>
              <th>Description</th>
              <th className="inv-r">Qty</th>
              <th className="inv-r">Rate</th>
              {hasTax && <th className="inv-r">Taxable</th>}
              {hasTax && <th className="inv-r">{taxLabel}</th>}
              <th className="inv-r">Amount</th>
            </tr>
          </thead>
          <tbody>
            {(inv.items || []).map((it, i) => (
              <tr key={i}>
                <td className="inv-n">{i + 1}</td>
                <td className="inv-desc">{it.description}</td>
                <td className="inv-r">{num(it.qty)}</td>
                <td className="inv-r">{fmt(it.rate, c)}</td>
                {hasTax && <td className="inv-r">{fmt(it.amount, c)}</td>}
                {hasTax && <td className="inv-r">{fmt(it.tax, c)}<div className="inv-sub">@ {num(it.tax_rate)}%</div></td>}
                <td className="inv-r inv-strong">{fmt((it.amount || 0) + (it.tax || 0), c)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <section className="inv-bottom">
          <div className="inv-words">
            <div className="inv-label">Amount in words</div>
            <div className="inv-strong">{amountInWords(inv.total, c)}</div>
            {settings?.bank_details && (
              <div className="inv-block">
                <div className="inv-label">Payment details</div>
                <div className="inv-pre">{settings.bank_details}</div>
              </div>
            )}
          </div>
          <table className="inv-totals">
            <tbody>
              <tr><th>Subtotal</th><td>{fmt(inv.subtotal, c)}</td></tr>
              {hasTax && <tr><th>{taxLabel}</th><td>{fmt(inv.tax_total, c)}</td></tr>}
              {inv.discount > 0 && <tr><th>Discount</th><td>− {fmt(inv.discount, c)}</td></tr>}
              <tr className="inv-grand"><th>Total</th><td>{fmt(inv.total, c)}</td></tr>
              {(inv.amount_paid || 0) > 0 && <tr><th>Paid</th><td>− {fmt(inv.amount_paid, c)}</td></tr>}
              {(inv.amount_paid || 0) > 0 && <tr className="inv-strong"><th>Balance due</th><td>{fmt(inv.balance, c)}</td></tr>}
            </tbody>
          </table>
        </section>

        {payments.length > 0 && (
          <section className="inv-block">
            <div className="inv-label">Payments received</div>
            <table className="inv-pay">
              <thead><tr><th>Date</th><th>Mode</th><th>Reference</th><th className="inv-r">Amount</th></tr></thead>
              <tbody>
                {payments.map((p, i) => (
                  <tr key={p.id || i}><td>{fmtDate(p.date)}</td><td>{String(p.mode || '').toUpperCase()}</td><td>{p.reference || '—'}</td><td className="inv-r">{fmt(p.amount, c)}</td></tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {(inv.notes || inv.terms) && (
          <section className="inv-notes">
            {inv.notes && <div><div className="inv-label">Notes</div><div className="inv-pre">{inv.notes}</div></div>}
            {inv.terms && <div><div className="inv-label">Terms &amp; conditions</div><div className="inv-pre">{inv.terms}</div></div>}
          </section>
        )}

        <footer className="inv-foot">
          <div className="inv-muted">This is a computer-generated invoice.</div>
          <div className="inv-sign">
            <div>For {seller}</div>
            <div className="inv-sign-line">Authorised signatory</div>
          </div>
        </footer>
      </div>
    </div>,
    document.body,
  )
}
