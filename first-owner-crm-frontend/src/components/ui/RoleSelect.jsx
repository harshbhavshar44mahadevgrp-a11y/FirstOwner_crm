// ─────────────────────────────────────────────────────────────────────────────
// RoleSelect.jsx — Login screen ka "Select Role" dropdown  [UI]
//
// Shared <Select> ke upar ek chhota wrapper — bas har role ka icon, uska
// gradient colour aur ek line description add karta hai.
// ─────────────────────────────────────────────────────────────────────────────
import { useMemo } from 'react'
import { ROLE_ORDER, ROLES } from '../../data/roles'
import { CalendarCheck2 } from 'lucide-react'
import Select from './Select'

// Role nahi, ek alag darwaza — login ke baad sirf Attendance Portal khulta hai
export const PORTAL_OPTION = 'attendance'

export default function RoleSelect({ value, onChange, placeholder = 'Select your role' }) {
  const options = useMemo(() => ROLE_ORDER.map((id) => ({
    value: id,
    label: ROLES[id].label,
    desc: ROLES[id].desc,
    icon: ROLES[id].icon,
    badge: ROLES[id].badge,
  })).concat({
    value: PORTAL_OPTION,
    label: 'Attendance Portal',
    desc: 'Sirf attendance — Check-In / Check-Out, Half Day aur salary cut.',
    icon: CalendarCheck2,
    badge: ROLES[ROLE_ORDER[ROLE_ORDER.length - 1]].badge,
  }), [])

  return (
    <Select
      value={value}
      onChange={(e) => onChange?.(e.target.value)}
      options={options}
      placeholder={placeholder}
      ariaLabel="Select role"
      className="field rounded-xl px-3 py-2.5 text-[13.5px] font-bold text-slate-800"
    />
  )
}
