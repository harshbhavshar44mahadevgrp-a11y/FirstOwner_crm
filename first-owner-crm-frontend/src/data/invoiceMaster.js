/* ----- Invoice Master (Special Client Group) -----
   Invoiceable records pulled from Clients & Accounts / Special Form.
   Formula: Net Package + GST − Discount = Final Payable. */

export const INVOICE_STATUS = ['Not Created', 'Created', 'Sent', 'Paid']
export const BALANCE_STATUS = ['Pending', 'Partial', 'Cleared']

// CRM live hai — koi demo invoice nahi. Asli invoices Clients & Accounts se banti hain.
export const invoiceRecords = []

/* Net Package + GST − Discount = Final Payable ; Received/Balance tracked separately */
export function invoiceCalc(r) {
  const net = Number(r.net) || 0
  const pax = Number(r.pax) || 1
  const perPerson = Math.round(net / pax)
  const gstAmount = Math.round((net * (Number(r.gstPercent) || 0)) / 100)
  const finalPayable = Math.max(0, net + gstAmount - (Number(r.discount) || 0))
  const received = Math.min(Number(r.received) || 0, finalPayable)
  const balance = Math.max(0, finalPayable - received)
  return { net, netTotal: net, perPerson, gstAmount, finalPayable, received, balance }
}
