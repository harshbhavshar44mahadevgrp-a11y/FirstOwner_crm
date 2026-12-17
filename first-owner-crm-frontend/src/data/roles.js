import { Crown, ShieldCheck, UserRound } from 'lucide-react'

/*
 * Role-based access control for First Owner CRM.
 * `nav: 'all'` = every sidebar item. Otherwise, only the listed nav ids are visible.
 * Nav ids must match the ids in src/data/mockData.js (navMain + navGroups items).
 */
export const ROLES = {
  'super-admin': {
    id: 'super-admin',
    label: 'Super Admin',
    icon: Crown,
    badge: 'from-violet-500 to-fuchsia-500',
    accent: 'violet',
    desc: 'Full control — every module, accounts, settings, company profile and system health.',
    nav: 'all',
  },
  admin: {
    id: 'admin',
    label: 'Admin',
    icon: ShieldCheck,
    badge: 'from-brand-500 to-accent-500',
    accent: 'indigo',
    desc: 'Manage leads, customers, staff, approvals and reports. No critical system settings.',
    nav: [
      'dashboard', 'daily-tasks', 'leads', 'special-group',
      'approval', 'customer', 'quotations', 'bde-desk', 'invoice-master', 'brochure', 'blog-studio', 'team-profile', 'staff', 'reports',
      'expense-categories', 'meta-ads', 'master-data', 'activity-log', 'my-profile',
      // Account module (owner-partner stays super-admin only — capital & drawings)
      'receive-master', 'payment-master', 'banking-master', 'vendor', 'account-reports', 'cash-bank',
    ],
  },
  employee: {
    id: 'employee',
    label: 'Employee',
    icon: UserRound,
    badge: 'from-sky-500 to-blue-500',
    accent: 'sky',
    desc: 'Day-to-day work — leads, daily reporting, attendance and own profile.',
    nav: [
      'dashboard',
      'daily-tasks',    // → sirf "Mera Kaam" tab (assign / report admin ke liye)
      'bde-desk',      // → sirf BDE sub-role wale isme entry daal sakte hain (page khud check karta hai)
      'brochure',       // → client ko service brochure bana ke WhatsApp pe bhejna
      'staff',          // → sirf Daily Reporting / Attendance / Leave / Advance tabs
      'special-group',  // → sirf Invoice Master tab
      'blog-studio', 'team-profile', 'my-profile',
    ],
  },
}

/* Admin ke do type — CTO tech team sambhalta hai, BDM sales team.
 * Value = staff row ka `role` (sub-role) jo us admin ki team me aata hai.
 * Plain Admin / Super Admin ke liye koi team filter nahi. */
export const ADMIN_TEAMS = {
  CTO: ['Developer', 'MetaAds'],
  BDM: ['BDE', 'Sales Executive', 'Telecaller'],
}

/* Login screen aur User Management ke dropdown me yahi roles dikhte hain.
 * CRM me sirf teen role hain. */
export const ROLE_ORDER = ['super-admin', 'admin', 'employee']

/* Sales Portal (nav id 'bde-desk') — the BDM's sales team works here. */
export const isSalesRole = (subRole) =>
  ADMIN_TEAMS.BDM.some((r) => r.toLowerCase() === String(subRole || '').trim().toLowerCase())

/* Meta Ads Center (nav id 'meta-ads') — the MetaAds staff work here. */
export const isMetaAdsRole = (subRole) => String(subRole || '').trim().toLowerCase() === 'metaads'

export function roleCanAccess(roleId, navId, subRole = '') {
  // Employee side: only the sales sub-roles (BDE / Sales Executive / Telecaller).
  if (navId === 'bde-desk' && roleId === 'employee') return isSalesRole(subRole)
  if (navId === 'meta-ads' && roleId === 'employee') return isMetaAdsRole(subRole)
  const r = ROLES[roleId]
  if (!r) return false
  return r.nav === 'all' || r.nav.includes(navId)
}

/* ============================================================
   SUB-TAB permissions.

   Kai naye pages ke andar tabs hain (Clients & Accounts ke steps, Staff
   Management ke tabs, Special Group ke 3 tab). Purane CRM me ye alag-alag
   module the aur employee ko unme se sirf kuch hi dikhte the — payroll,
   incentive aur approval employee ke liye band the.

   Yahan wahi rule dohraya gaya hai. `null` = saare tabs allowed.
   ============================================================ */
const SUB_TABS = {
  // Super-admin ko koi kaam assign nahi karta — "Mera Kaam" bekaar hai
  'super-admin': {
    'daily-tasks': ['team', 'report'],
  },
  // Monthly Payroll = poori team ki salary ek screen par. Ye SIRF super-admin
  // ka kaam hai, admin ka bhi nahi — isliye admin ke staff tabs yahan ginaye
  // gaye hain (payroll list me nahi hai).
  admin: {
    staff: ['employees', 'reporting', 'daily-update', 'leaves', 'advance', 'salary-cut', 'incentive'],
  },
  employee: {
    // Employee List / Incentive Report = super-admin only
    // 'daily-update' — din me 2 baar ka work update employee khud deta hai
    staff: ['reporting', 'daily-update', 'attendance', 'leaves', 'advance', 'salary-cut'],
    // Special Form aur uski report super-admin only; sirf Invoice Master khula
    'special-group': ['invoice'],
    // Daily Work Tasks — employee sirf apna kaam dekhta/submit karta hai.
    // Assign karna aur team ka report sirf admin / super-admin ke paas hai.
    'daily-tasks': ['mine'],
  },
}

/* Kya is role ko `pageId` ke andar `tabId` dikhna chahiye? */
export function roleCanAccessTab(roleId, pageId, tabId) {
  if (!roleCanAccess(roleId, pageId)) return false
  const allowed = SUB_TABS[roleId]?.[pageId]
  return allowed ? allowed.includes(tabId) : true
}

/* Tab list ko role ke hisaab se chhaanta hai (tabs me `id` hona chahiye) */
export function filterTabsForRole(roleId, pageId, tabs) {
  const allowed = SUB_TABS[roleId]?.[pageId]
  if (!allowed) return tabs
  return tabs.filter((t) => allowed.includes(t.id))
}
