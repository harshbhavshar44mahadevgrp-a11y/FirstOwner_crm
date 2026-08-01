/* ----- Special Form Report -----
   Flattens every participant submission across all special forms into one
   report view. Generated from the specialForms master. */
import { specialForms } from './specialGroups'

export const REPORT_STATUS = ['Submitted', 'Verified', 'Approved', 'Rejected', 'Pending']
export const REPORT_AADHAAR = ['Verified', 'Pending', 'Not Uploaded']
const PTYPES = ['Student', 'Teacher', 'Employee', 'Member', 'Guest']

const NAMES = [
  'Lucky thakar', 'Narmada modi', 'Vaishali kapadiya', 'Rajvi', 'Riddhi pateliya',
  'Krish Shah', 'Aarav Patel', 'Diya Mehta', 'Kavya Joshi', 'Meet Solanki',
  'Heer Trivedi', 'Yash Chauhan', 'Priya Nair', 'Rohan Desai', 'Ananya Rana',
  'Dhruv Barot', 'Isha Modi', 'Kabir Vyas', 'Sara Pandya', 'Vivaan Shah',
  'Aditi Rathod', 'Neel Amin', 'Riya Suthar', 'Arjun Makwana', 'Zara Bhavsar',
  'Ved Prajapati', 'Myra Thakkar', 'Ayaan Gohil', 'Anaya Dave', 'Reyansh Iyer',
  'Kiara Chavda', 'Aryan Parmar', 'Tara Bhatt', 'Shivansh Rana', 'Prisha Mehta',
  'Advait Shah', 'Nitya Patel', 'Om Trivedi', 'Saanvi Joshi', 'Krishna Modi',
]

const pad = (n) => String(n).padStart(2, '0')
const compact = (d) => (d || '').slice(0, 10).replace(/-/g, '')
const fmt = (dt) =>
  `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())} ${pad(dt.getHours())}:${pad(dt.getMinutes())}`

function build() {
  const out = []
  let g = 0
  for (const f of specialForms) {
    const count = f.filled != null ? f.filled : 5
    const base = new Date(String(f.createdAt).replace(' ', 'T'))
    for (let k = 0; k < count; k++, g++) {
      const name = NAMES[g % NAMES.length]
      const hasEmail = g % 3 === 1
      const submit = new Date(base.getTime() + k * 92 * 60000)
      out.push({
        id: `sub-${g + 1}`,
        submissionNo: `FO-CORP-${compact(f.createdAt)}-${1000 + ((g * 137) % 9000)}`,
        formType: f.formType,
        org: f.org,
        service: f.service,
        startDate: f.startDate,
        participant: name,
        mobile: String(7000000000 + ((g * 84613) % 2999999999)),
        email: hasEmail ? `${name.split(' ')[0].toLowerCase()}${g}@gmail.com` : '',
        participantType: f.formType === 'General' && g % 4 === 0 ? PTYPES[g % PTYPES.length] : '',
        designation: '',
        department: '',
        status: REPORT_STATUS[g % REPORT_STATUS.length],
        aadhaar: REPORT_AADHAAR[g % REPORT_AADHAAR.length],
        submitDate: fmt(submit),
      })
    }
  }
  return out
}

export const specialFormSubmissions = build()
