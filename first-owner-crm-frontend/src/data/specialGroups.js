import { FileText, BarChart3, ReceiptText } from 'lucide-react'

/* ---- Special Group tabs ---- */
export const SPECIAL_TABS = [
  { id: 'form',    label: 'Special Form',        icon: FileText },
  { id: 'report',  label: 'Special Form Report', icon: BarChart3 },
  { id: 'invoice', label: 'Invoice Master',      icon: ReceiptText },
]

export const FORM_TYPES = ['School', 'Corporate', 'Society', 'Group', 'General']
export const SPECIAL_STATUS = ['Active', 'Inactive']

/* Shared self-declaration text shown on every public registration form */
export const SELF_DECLARATION =
  'I, the undersigned, hereby agree to strictly adhere to the discipline of the program organized by First Owner. I will follow all instructions provided by the organizer(s) or the authority figure(s) at all times during the event. In the event of any accident, illness, or injury, I agree that I shall not hold First Owner, its organizer(s), or associated personnel wholly or partly responsible. I further declare that I have not been suffering from any infectious illness over the past month and confirm that I am in good health and fit to participate in the program. I understand that the information provided by me is true and correct to the best of my knowledge. I also undertake the responsibility to inform First Owner of any changes in my health condition immediately.'

/* ---- Special Form records ---- */
export const specialForms = []
