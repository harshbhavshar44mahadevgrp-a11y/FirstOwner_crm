import { CASH_ACCOUNT } from '../data/accounts'

/*
 * Cash / Bank ledger ab kisi stored `ledger` array se nahi banta — Receive
 * Master (money in) aur Payment Master (money out) ki asli server entries se
 * derive hota hai. Cash in hand bhi wahi entries se nikalta hai, koi hardcoded
 * balance nahi. Cash/Bank page aur Account Reports ka Day Book — dono yahi
 * helper use karte hain taaki numbers hamesha match karein.
 */

/* Entry kis account me gayi — bank chuna hai to wahi, warna Cash mode = cash */
export const accountOf = (r) => r.bank || (r.mode === 'Cash' ? CASH_ACCOUNT.bankName : '—')

const num = (v) => Number(v || 0)

/* Receipts + payments → ek ledger list (newest first, id date ke order me) */
export function buildLedger(receipts = [], payments = []) {
  const rows = [
    ...receipts.map((r) => ({
      date: r.date || '',
      particulars: `${r.receiptNo ? `${r.receiptNo} — ` : ''}${r.customer || 'Receipt'}${r.service ? ` · ${r.service}` : ''}`,
      account: accountOf(r),
      mode: r.mode || '—',
      type: 'in',
      amount: num(r.amount),
    })),
    ...payments.map((p) => ({
      date: p.date || '',
      particulars: `${p.voucherNo ? `${p.voucherNo} — ` : ''}${p.paidTo || 'Payment'}${p.category ? ` · ${p.category}` : ''}`,
      account: accountOf(p),
      mode: p.mode || '—',
      type: 'out',
      amount: num(p.amount),
    })),
  ]
  rows.sort((a, b) => (a.date === b.date ? 0 : a.date < b.date ? -1 : 1))
  // id purani entry se nayi entry tak badhta hai — running balance isi order me banta hai
  return rows.map((r, i) => ({ id: i + 1, ...r })).reverse()
}

/* Cash in hand = cash account ki saari credit − debit entries */
export function cashInHand(receipts = [], payments = []) {
  const isCash = (r) => accountOf(r) === CASH_ACCOUNT.bankName
  const inn = receipts.filter(isCash).reduce((s, r) => s + num(r.amount), 0)
  const out = payments.filter(isCash).reduce((s, p) => s + num(p.amount), 0)
  return inn - out
}
