/* ----- Expense Categories master (main + sub) ----- */
/* Admin can add Main Expense Category and Sub Expense Category. */
/* Expense forms across the CRM use this master list. */

export const expenseCategories = [
  { id: 'ec-1', main: 'Cloud & Infrastructure', sub: 'AWS / Azure / GCP Hosting', status: 'Active', note: '' },
  { id: 'ec-2', main: 'Cloud & Infrastructure', sub: 'Domain & SSL Certificates', status: 'Active', note: '' },
  { id: 'ec-3', main: 'Cloud & Infrastructure', sub: 'Vercel / Netlify / Storage', status: 'Active', note: '' },
  { id: 'ec-4', main: 'API & Software Tools', sub: 'OpenAI / Claude API Fees', status: 'Active', note: '' },
  { id: 'ec-5', main: 'API & Software Tools', sub: 'Figma / Adobe Creative Cloud', status: 'Active', note: '' },
  { id: 'ec-6', main: 'API & Software Tools', sub: 'GitHub / Jira / Slack / Workspace', status: 'Active', note: '' },
  { id: 'ec-7', main: 'API & Software Tools', sub: 'Twilio / WhatsApp API Gateway', status: 'Active', note: '' },
  { id: 'ec-8', main: 'Contractors & Freelancers', sub: 'UI/UX Freelancer Payout', status: 'Active', note: '' },
  { id: 'ec-9', main: 'Contractors & Freelancers', sub: 'External Developer Payout', status: 'Active', note: '' },
  { id: 'ec-10', main: 'Contractors & Freelancers', sub: 'QA & Security Auditor Fee', status: 'Active', note: '' },
  { id: 'ec-11', main: 'Marketing & Ads', sub: 'Google Ads & Meta Ads', status: 'Active', note: '' },
  { id: 'ec-12', main: 'Marketing & Ads', sub: 'SEO & Content Writing', status: 'Active', note: '' },
  { id: 'ec-13', main: 'Office & Hardware', sub: 'Office Rent & Electricity', status: 'Active', note: '' },
  { id: 'ec-14', main: 'Office & Hardware', sub: 'High-speed Internet & Wi-Fi', status: 'Active', note: '' },
  { id: 'ec-15', main: 'Office & Hardware', sub: 'Laptops & Workstations', status: 'Active', note: '' },
  { id: 'ec-16', main: 'Team & Payroll', sub: 'Developer Salary', status: 'Active', note: '' },
  { id: 'ec-17', main: 'Team & Payroll', sub: 'Project Manager Salary', status: 'Active', note: '' },
  { id: 'ec-18', main: 'Team & Payroll', sub: 'Performance Bonus & Perks', status: 'Active', note: '' },
  { id: 'ec-19', main: 'Finance & Legal', sub: 'CA / GST / Corporate Legal', status: 'Active', note: '' },
  { id: 'ec-20', main: 'Finance & Legal', sub: 'Bank & Payment Gateway Charges', status: 'Active', note: '' },
  { id: 'ec-21', main: 'Other', sub: 'Miscellaneous Expenses', status: 'Active', note: '' },
]

export const MAIN_META = {
  'Cloud & Infrastructure': { icon: 'Server',   grad: 'from-blue-500 to-indigo-500',    text: '#24564c', soft: 'rgba(47,109,96,0.12)' },
  'API & Software Tools':   { icon: 'Code',     grad: 'from-purple-500 to-violet-500',  text: '#a06238', soft: 'rgba(192,121,79,0.12)' },
  'Contractors & Freelancers': { icon: 'UsersRound', grad: 'from-emerald-500 to-teal-500', text: '#27794f', soft: 'rgba(53,148,99,0.12)' },
  'Marketing & Ads':        { icon: 'Megaphone',grad: 'from-rose-500 to-pink-500',      text: '#e11d48', soft: 'rgba(244,63,94,0.12)' },
  'Office & Hardware':      { icon: 'Building2',grad: 'from-slate-500 to-slate-600',    text: '#545348', soft: 'rgba(110,109,98,0.14)' },
  'Team & Payroll':         { icon: 'Users',    grad: 'from-sky-500 to-blue-500',       text: '#2c6241', soft: 'rgba(61,128,85,0.12)' },
  'Finance & Legal':        { icon: 'Landmark', grad: 'from-amber-500 to-orange-500',   text: '#d97706', soft: 'rgba(245,158,11,0.12)' },
  'Other':                  { icon: 'Tag',      grad: 'from-violet-500 to-purple-500',  text: '#96804d', soft: 'rgba(179,154,99,0.12)' },
}

export const MAIN_FALLBACK = { icon: 'Tag', grad: 'from-violet-500 to-purple-500', text: '#96804d', soft: 'rgba(179,154,99,0.12)' }
