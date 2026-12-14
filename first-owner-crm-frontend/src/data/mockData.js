import {
  LayoutDashboard, Phone, BookOpen, BookMarked, Users2, CheckCircle2,
  UserRound, UserCog, UserX, FileBarChart2, Database, Wallet, ReceiptText,
  Settings, Building2, Palette, MessageSquareText, Activity, HeartPulse, CircleUser,
  UsersRound, Bot, Megaphone, Facebook, MessagesSquare,
  Inbox, Send, Landmark, Handshake, Truck, ClipboardList, PiggyBank, PenLine, IdCard,
  Code2, Briefcase, Laptop, ListTodo, Headset, FileText, Archive,
} from 'lucide-react'

/* ----- Current user ----- */
export const currentUser = {
  name: 'Super Admin',
  role: 'Super Admin',
  initials: 'SA',
}

/* ----- Sidebar navigation ----- */
export const navMain = [
  { id: 'dashboard', label: 'Main Dashboard', icon: LayoutDashboard },
  // Roz ka kaam — admin assign karta hai, team submit karti hai
  { id: 'daily-tasks', label: 'Daily Work Tasks', icon: ListTodo },
  { id: 'approval', label: 'Approvals & Signoffs', icon: CheckCircle2 },
  { id: 'customer', label: 'Clients & Accounts', icon: Building2 },
  // Every quotation made from a lead (super admin edits, admin views)
  { id: 'quotations', label: 'Quotations', icon: FileText },
  // Client ko bhejne wala customized service brochure (packages + pricing)
  { id: 'brochure', label: 'Brochure Studio', icon: BookOpen },
  { id: 'blog-studio', label: 'Blog & Case Studies', icon: PenLine },
  { id: 'team-profile', label: 'Company & Tech Profile', icon: IdCard },
  { id: 'staff', label: 'Staff & Developers', icon: UserCog },
  // People who left — hidden everywhere else, history kept here (super admin only)
  { id: 'ex-employees', label: 'Ex-Employees', icon: UserX },
  // BDE team remote kaam karti hai — apni lead entries yahan bhejti hai
  { id: 'bde-desk', label: 'Sales Portal', icon: Headset },
  // Camera se attendance — enroll, kiosk aur roz ka photo record ek hi jagah
]

export const navGroups = [
  {
    id: 'account',
    label: 'Finance & Billing',
    icon: Wallet,
    items: [
      { id: 'invoice-master',     label: 'Invoice Master',           icon: FileText },
      { id: 'receive-master',     label: 'Client Invoices (Receive)', icon: Inbox },
      { id: 'payment-master',     label: 'Payment Master',           icon: Send },
      { id: 'banking-master',     label: 'Company Bank Accounts',     icon: Landmark },
      { id: 'account-reports',    label: 'Financial Reports',        icon: ClipboardList },
      { id: 'expense-categories', label: 'Expense Categories',      icon: ReceiptText },
      { id: 'owner-vouchers',     label: 'Super Admin Vouchers',     icon: ReceiptText },
      { id: 'reports',            label: 'Analytics & Reports',      icon: FileBarChart2 },
    ],
  },
  {
    id: 'marketing',
    label: 'Marketing',
    icon: Megaphone,
    items: [
      { id: 'meta-ads', label: 'Meta Ads Center', icon: Facebook },
    ],
  },
  {
    id: 'automation',
    label: 'Automation',
    icon: Database,
    items: [
      { id: 'master-data', label: 'Master Data', icon: Database },
    ],
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: Settings,
    items: [
      { id: 'user-management', label: 'User Management',    icon: UsersRound },
      { id: 'activity-log',    label: 'Activity Log',        icon: Activity },
      { id: 'my-profile',      label: 'My Profile',          icon: CircleUser },
    ],
  },
  {
    // Old screens kept for history. New leads live in the Sales Portal.
    id: 'archived',
    label: 'Archived',
    icon: Archive,
    items: [
      { id: 'leads', label: 'Leads & Inquiries (old)', icon: Phone },
    ],
  },
]

/* ----- Scope filter chips ----- */
export const scopeAudience = ['My Data', 'All Team']
export const scopePeriod = ['Today', 'This Month', 'Overall']

/* ----- Primary KPI cards (top grid) ----- */
export const primaryKpis = []

/* ----- Command Center KPI cards ----- */
export const commandKpis = []

/* ----- Account Summary table ----- */
export const accountSummary = []

/* ----- All Pending Work table ----- */
export const pendingWork = []

/* ----- Mini trend data for KPI sparklines ----- */
export const sparkTrends = {
  collection: [45, 40, 52, 58, 63, 60, 72, 78, 85],
  expense:    [22, 30, 28, 24, 32, 26, 20, 23, 18],
  netcash:    [20, 28, 35, 40, 48, 52, 60, 66, 74],
}

/* ----- Revenue chart (7-day) ----- */
export const revenueSeries = []
