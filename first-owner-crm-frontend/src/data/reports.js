import {
  Users2, Wallet, Truck, Undo2, BadgeIndianRupee, TrendingUp,
  CalendarRange, CalendarCheck, CalendarClock,
  Layers, ArrowLeftRight, Building2, Wrench, ShieldCheck,
  CalendarDays, Briefcase, UsersRound,
} from 'lucide-react'

/* ============================================================
   First Owner CRM — Reports workspace
   Data-driven config: each report sirf apne stats, filters aur
   columns define karta hai. The page renders any of them.
   Business rows ab server se aati hain — collection `reports`,
   har row me ek `report` field hai jo report id se match karti hai.
   ============================================================ */

import { SERVICE_OPTIONS as SERVICES } from './services'
import { currentMonth } from '../lib/payroll'

const n = (v) => Number(v) || 0

/* Aaj se peeche `n` mahine — "2026-10", "2026-09", … (naye se purane) */
function lastMonths(n) {
  const [y, m] = currentMonth().split('-').map(Number)
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(y, m - 1 - i, 1)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  })
}

/* ---------- 1. Client & Service Requirement Report ---------- */
const participant = {
  id: 'participant',
  label: 'Client Report',
  icon: Users2,
  title: 'Client & Service Requirement Report',
  desc: 'Every registered client across active projects — with requirement, service package & pending collection.',
  accent: 'indigo',
  stats: (rows) => {
    const totalPending = rows.reduce((s, r) => s + r.pending, 0)
    return [
      { label: 'Total Clients', value: rows.length, accent: 'indigo', icon: UsersRound },
      { label: 'With Pending Dues', value: rows.filter((r) => r.pending > 0).length, accent: 'cyan', icon: Users2 },
      { label: 'Pending Collection', value: totalPending, prefix: '₹', accent: 'rose', icon: CalendarClock },
      { label: 'Fully Settled', value: rows.filter((r) => r.pending === 0).length, accent: 'emerald', icon: Wallet },
    ]
  },
  filters: [
    { key: 'requirement', label: 'Service Requirement', icon: Briefcase, type: 'select', options: SERVICES, hint: 'Filter by service package.' },
    { key: 'status', label: 'Collection Status', icon: Wallet, type: 'select', options: ['Cleared', 'Pending', 'Partial'], hint: 'Payment status on file.' },
  ],
  columns: [
    { key: 'srNo', label: 'Sr No', type: 'id' },
    { key: 'customer', label: 'Client Name', type: 'avatar' },
    { key: 'requirement', label: 'Service / Requirement', type: 'text' },
    { key: 'contact', label: 'Contact Number', type: 'text' },
    { key: 'city', label: 'City / Location', type: 'muted' },
    { key: 'pending', label: 'Pending Collection', type: 'currency', align: 'right' },
  ],
}

/* ---------- 2. Account Report ---------- */
const account = {
  id: 'account',
  label: 'Account Report',
  icon: Wallet,
  title: 'Account Report',
  desc: 'Full received / paid ledger with running balance across every account head.',
  accent: 'cyan',
  stats: (rows) => {
    const received = rows.reduce((s, r) => s + r.received, 0)
    const paid = rows.reduce((s, r) => s + r.paid, 0)
    return [
      { label: 'Total Entries', value: rows.length, accent: 'blue', icon: Layers },
      { label: 'Total Received', value: received, prefix: '₹', accent: 'emerald', icon: TrendingUp },
      { label: 'Total Paid', value: paid, prefix: '₹', accent: 'rose', icon: ArrowLeftRight },
      { label: 'Net Balance', value: received - paid, prefix: '₹', accent: 'cyan', icon: Wallet },
    ]
  },
  filters: [
    { key: 'type', label: 'Type', icon: ArrowLeftRight, type: 'select', options: ['Received', 'Paid'], hint: 'Money in vs money out.' },
    { key: 'head', label: 'Account Head', icon: Layers, type: 'select', options: ['Full Payment', 'Advance Payment', 'Project Payment / Expense', 'Office Expense', 'Director / Partner Withdrawal', 'Order Receive', 'Project Income', 'Loan Receive', 'Salary Advance', 'Project Expense', 'Staff Expense', 'Vendor Payment', 'Vendor Opening Balance', 'Account Opening Balance', 'Order Cancelled Refund', 'Other'], hint: 'All ledger heads.' },
    { key: 'fromDate', label: 'From Date', icon: CalendarRange, type: 'date', hint: 'Ledger start date.' },
    { key: 'toDate', label: 'To Date', icon: CalendarRange, type: 'date', hint: 'Ledger end date.' },
  ],
  columns: [
    { key: 'date', label: 'Date', type: 'date' },
    { key: 'type', label: 'Type', type: 'badge', align: 'center' },
    { key: 'head', label: 'Account', type: 'muted' },
    { key: 'party', label: 'Party', type: 'avatar' },
    { key: 'particular', label: 'Particular', type: 'text' },
    { key: 'received', label: 'Received', type: 'currency', align: 'right' },
    { key: 'paid', label: 'Paid', type: 'currency', align: 'right' },
    { key: 'mode', label: 'Mode', type: 'muted' },
    { key: 'approvedBy', label: 'Approved By', type: 'muted' },
    { key: 'ref', label: 'Ref', type: 'id' },
  ],
}

/* ---------- 3. Vendor Wise Report ---------- */
const vendor = {
  id: 'vendor',
  label: 'Vendor Wise',
  icon: Truck,
  title: 'Vendor Wise Report',
  desc: 'Received vs paid for every vendor & service partner.',
  accent: 'amber',
  stats: (rows) => {
    const vendors = new Set(rows.map((r) => r.vendor)).size
    const received = rows.reduce((s, r) => s + r.received, 0)
    const paid = rows.reduce((s, r) => s + r.paid, 0)
    return [
      { label: 'Vendors', value: vendors, accent: 'amber', icon: Building2 },
      { label: 'Total Entries', value: rows.length, accent: 'indigo', icon: Wrench },
      { label: 'Total Paid', value: paid, prefix: '₹', accent: 'rose', icon: Wallet },
      { label: 'Vendor Balance', value: received - paid, prefix: '₹', accent: 'cyan', icon: CalendarClock },
    ]
  },
  filters: [
    { key: 'vendor', label: 'Vendor', icon: Building2, type: 'select', options: ['Ambika Tech Solutions', 'Harsh Bhavsar', 'Mahavir Digital Services'], hint: 'All active vendors.' },
    { key: 'fromDate', label: 'From Date', icon: CalendarRange, type: 'date', hint: 'Entry period start.' },
    { key: 'toDate', label: 'To Date', icon: CalendarRange, type: 'date', hint: 'Entry period end.' },
  ],
  columns: [
    { key: 'date', label: 'Date', type: 'date' },
    { key: 'vendor', label: 'Vendor', type: 'avatar' },
    { key: 'type', label: 'Type', type: 'badge', align: 'center' },
    { key: 'particular', label: 'Particular', type: 'text' },
    { key: 'received', label: 'Received', type: 'currency', align: 'right' },
    { key: 'paid', label: 'Paid', type: 'currency', align: 'right' },
    { key: 'mode', label: 'Mode', type: 'muted' },
  ],
}

/* ---------- 4. Refund Report ---------- */
const refund = {
  id: 'refund',
  label: 'Refund Report',
  icon: Undo2,
  title: 'Refund Received / Paid Report',
  desc: 'Cancellations & refunds received or paid, with approval status.',
  accent: 'rose',
  stats: (rows) => {
    const received = rows.reduce((s, r) => s + r.received, 0)
    const paid = rows.reduce((s, r) => s + r.paid, 0)
    return [
      { label: 'Total Entries', value: rows.length, accent: 'violet', icon: Undo2 },
      { label: 'Refund Received', value: received, prefix: '₹', accent: 'emerald', icon: ShieldCheck },
      { label: 'Refund Paid', value: paid, prefix: '₹', accent: 'rose', icon: ArrowLeftRight },
      { label: 'Net Refund', value: received - paid, prefix: '₹', accent: 'amber', icon: CalendarClock },
    ]
  },
  filters: [
    { key: 'service', label: 'Service / Requirement', icon: Briefcase, type: 'select', options: SERVICES, hint: 'Refunds by service package.' },
    { key: 'type', label: 'Type', icon: ShieldCheck, type: 'select', options: ['Received', 'Paid'], hint: 'Refund direction.' },
    { key: 'fromDate', label: 'From Date', icon: CalendarRange, type: 'date', hint: 'Request window start.' },
    { key: 'toDate', label: 'To Date', icon: CalendarRange, type: 'date', hint: 'Request window end.' },
  ],
  columns: [
    { key: 'date', label: 'Date', type: 'date' },
    { key: 'customer', label: 'Customer / Vendor', type: 'avatar' },
    { key: 'service', label: 'Service / Requirement', type: 'service' },
    { key: 'type', label: 'Type', type: 'badge', align: 'center' },
    { key: 'received', label: 'Received', type: 'currency', align: 'right' },
    { key: 'paid', label: 'Paid', type: 'currency', align: 'right' },
    { key: 'status', label: 'Status', type: 'badge', align: 'center' },
  ],
}

/* ---------- 5. Salary Report ---------- */
const salary = {
  id: 'salary',
  label: 'Salary Report',
  icon: BadgeIndianRupee,
  title: 'Salary Report',
  desc: 'Monthly payroll — basic, allowance, incentive, overtime, advance and net payout.',
  accent: 'emerald',
  stats: (rows) => {
    return [
      // n() ke bina ek bhi khaali field poore total ko NaN kar deti thi.
      { label: 'Employees', value: rows.length, accent: 'blue', icon: Briefcase },
      { label: 'Total Advance', value: rows.reduce((s, r) => s + n(r.advance), 0), prefix: '₹', accent: 'amber', icon: TrendingUp },
      { label: 'Total Net Salary', value: rows.reduce((s, r) => s + n(r.net), 0), prefix: '₹', accent: 'emerald', icon: BadgeIndianRupee },
      { label: 'Gross Payroll', value: rows.reduce((s, r) => s + n(r.basic) + n(r.allowance) + n(r.incentive) + n(r.overtime), 0), prefix: '₹', accent: 'indigo', icon: Wallet },
    ]
  },
  filters: [
    // Pehle yahan sirf '2026-07' hardcoded tha — isliye kisi bhi dusre mahine
    // ki entry filter me chun hi nahi sakti thi. Ab aaj se peeche 24 mahine,
    // naye se purane.
    { key: 'month', label: 'Month', icon: CalendarDays, type: 'select', options: lastMonths(24), hint: 'Payroll cycle month.' },
  ],
  columns: [
    { key: 'name', label: 'Employee', type: 'avatar' },
    { key: 'month', label: 'Month', type: 'muted' },
    { key: 'basic', label: 'Basic Salary', type: 'currency', align: 'right' },
    { key: 'allowance', label: 'Allowance', type: 'currency', align: 'right' },
    { key: 'incentive', label: 'Incentive', type: 'currency', align: 'right' },
    { key: 'overtime', label: 'Overtime', type: 'currency', align: 'right' },
    { key: 'advance', label: 'Advance', type: 'currency', align: 'right' },
    { key: 'net', label: 'Net Salary', type: 'currency', align: 'right' },
  ],
}

/* ---------- 6. Project P&L Report ---------- */
const pnl = {
  id: 'pnl',
  label: 'Project P&L',
  icon: TrendingUp,
  title: 'Project Profit and Loss Report',
  desc: 'Project value, collection, vendor/development expense and net profit/loss per project.',
  accent: 'violet',
  stats: (rows) => {
    return [
      { label: 'Project Rows', value: rows.length, accent: 'violet', icon: Briefcase },
      { label: 'Payment In', value: rows.reduce((s, r) => s + r.revenue, 0), prefix: '₹', accent: 'cyan', icon: TrendingUp },
      { label: 'Payment Out / Expense', value: rows.reduce((s, r) => s + r.cost, 0), prefix: '₹', accent: 'amber', icon: ArrowLeftRight },
      { label: 'Net Profit / Loss', value: rows.reduce((s, r) => s + r.profit, 0), prefix: '₹', accent: 'emerald', icon: Wallet },
    ]
  },
  filters: [
    { key: 'service', label: 'Service / Project', icon: Briefcase, type: 'select', options: SERVICES, hint: 'Filter by service.' },
    { key: 'startDate', label: 'Start Date', icon: CalendarCheck, type: 'date', hint: 'Project start date.' },
    { key: 'status', label: 'Result', icon: ShieldCheck, type: 'select', options: ['Profit', 'Loss'], hint: 'Profit or loss projects only.' },
  ],
  columns: [
    { key: 'startDate', label: 'Start Date', type: 'date' },
    { key: 'service', label: 'Service / Project', type: 'service' },
    { key: 'orders', label: 'Orders', type: 'pax', align: 'center' },
    { key: 'pax', label: 'Qty / Team', type: 'pax', align: 'center' },
    { key: 'revenue', label: 'Payment In', type: 'currency', align: 'right' },
    { key: 'collected', label: 'Collected', type: 'currency', align: 'right' },
    { key: 'pending', label: 'Pending', type: 'currency', align: 'right' },
    { key: 'cost', label: 'Payment Out', type: 'currency', align: 'right' },
    { key: 'refund', label: 'Refund', type: 'currency', align: 'right' },
    { key: 'profit', label: 'Profit/Loss', type: 'currency', align: 'right' },
    { key: 'status', label: 'Status', type: 'badge', align: 'center' },
  ],
}

export const REPORTS = [participant, account, vendor, refund, salary, pnl]
export const REPORT_TABS = REPORTS.map(({ id, label, icon }) => ({ id, label, icon }))
export const getReport = (id) => REPORTS.find((r) => r.id === id) || REPORTS[0]
