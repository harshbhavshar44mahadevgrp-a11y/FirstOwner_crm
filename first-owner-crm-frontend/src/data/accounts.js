/* ============================================================
   Account module — Receive · Payment · Banking · Owner/Partner
   · Vendor · Cash/Bank · Account Reports
   ============================================================ */

export const PAY_MODES = ['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Card']
export const BANK_TYPES = ['Current', 'Savings', 'OD / CC']
export const VENDOR_TYPES = ['Hosting & Cloud', 'Software & SaaS', 'Freelancers & Editors', 'Media & Equipment', 'Domain & SSL', 'Marketing & PR', 'Other']
export const PARTY_TYPES = ['Vendor', 'Staff', 'Owner', 'Other']
export const OWNER_ROLES = ['Owner', 'Partner', 'Investor']
export const STATUS = ['Active', 'Inactive']

/* ---------------- Receive Master (money in) ---------------- */
export const receipts = []

/* ---------------- Payment Master (money out) ---------------- */
export const payments = []

export const PAYMENT_CATEGORIES = [
  'Hosting & Cloud', 'Software & SaaS', 'Freelancer / Editor Fees', 'Media Equipment Rental',
  'Domain & SSL', 'Marketing & Ads', 'Office & Admin', 'Salary / Advance', 'Incentive', 'Other',
]

/* ---------------- Banking Master ---------------- */
export const banks = []

export const DEFAULT_BANKS = [
  'HDFC Bank',
  'State Bank of India (SBI)',
  'ICICI Bank',
  'Axis Bank',
  'Kotak Mahindra Bank',
  'Bank of Baroda (BOB)',
  'UPI / QR Code Direct',
  'Cash in Hand'
]

export const accountOptions = (bankRows = []) => {
  const dynamic = (bankRows || []).map((b) => b.bankName).filter(Boolean)
  return [...new Set([...dynamic, ...DEFAULT_BANKS])]
}

// Cash account sirf ek label hai — asli balance receipts/payments se compute
// hota hai (src/lib/accountLedger.js → cashInHand), yahan hardcode nahi.
export const CASH_ACCOUNT = { id: 'cash', bankName: 'Cash in Hand', currentBalance: 0 }

/* ---------------- Owner / Partner ---------------- */
export const owners = []

/* ---------------- Vendor ---------------- */
export const vendors = []

/* ---------------- Cash / Bank ledger ---------------- */
export const ledger = []

/* ---------------- Account Reports ---------------- */
export const REPORT_TABS = [
  { id: 'daybook',     label: 'Day Book' },
  { id: 'receivable',  label: 'Receivables' },
  { id: 'payable',     label: 'Payables' },
  { id: 'cashflow',    label: 'Cash Flow' },
  { id: 'expense',     label: 'Expense Summary' },
]

export const receivables = []

export const payables = []

export const cashflow = []

export const expenseSummary = []
