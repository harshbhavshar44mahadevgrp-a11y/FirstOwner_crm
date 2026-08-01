/* Builds the full Customer Details object (for the View modal) from a customer row. */
import { formatINR } from './format'

function buildServiceHistory(c) {
  const orders = Number(c.orders) || 0
  if (!orders) return '-'
  const per = Math.round((Number(c.business) || 0) / orders)
  const count = Math.min(orders, 12)
  let remainingPending = Number(c.pending) || 0
  const startNo = 140 + (c.id || 1)
  const entries = []
  for (let i = 0; i < count; i++) {
    const no = startNo - i
    const thisPending = remainingPending >= per ? per : remainingPending > 0 ? remainingPending : 0
    remainingPending -= thisPending
    const received = per - thisPending
    const status = thisPending > 0 ? 'Payment Pending' : 'Approved'
    entries.push(
      `#${no} - ${c.lastService} (${c.lastOrderDate}) - ${status} - Total Rs ${formatINR(per)} - Received Rs ${formatINR(received)} - Pending Rs ${formatINR(thisPending)}`
    )
  }
  return entries.join('  |  ')
}

function buildPackageHistory(c) {
  const orders = Number(c.orders) || 0
  if (!orders) return '-'
  const per = Math.round((Number(c.business) || 0) / orders)
  return `${c.lastService} × ${orders} orders  |  Avg Rs ${formatINR(per)} / order  |  Total Rs ${formatINR(c.business)}  |  Received Rs ${formatINR(c.paid)}  |  Pending Rs ${formatINR(c.pending)}`
}

export function buildCustomerDetail(c) {
  return {
    id: c.id,
    manualId: c.manualId || '-',
    name: c.name || '-',
    mobile: c.mobile || '-',
    whatsapp: c.whatsapp || '-',
    email: c.email || '-',
    city: c.city || '-',
    address: c.address || '-',
    type: c.type || '-',
    source: c.source || 'Clients & Accounts',
    status: c.status || '-',
    orders: c.orders ?? 0,
    persons: c.persons ?? 0,
    business: c.business ?? 0,
    paid: c.paid ?? 0,
    pending: c.pending ?? 0,
    refund: c.refund ?? 0,
    latestOrderStatus: c.latestOrderStatus || 'Approved',
    paymentHistory: c.paymentHistory || '-',
    lastService: c.lastService || '-',
    lastOrderDate: c.lastOrderDate || '-',
    leadCount: c.leads ?? '-',
    lastFollowUp: c.lastFollowUp || '-',
    assignedTo: c.assignedTo || '',
    serviceHistory: buildServiceHistory(c),
    packageHistory: buildPackageHistory(c),
  }
}
