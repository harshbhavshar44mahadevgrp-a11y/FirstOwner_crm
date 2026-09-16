import { useState } from 'react'
import { motion } from 'motion/react'
import { Construction, Lock } from 'lucide-react'
import { useAuth } from './context/Auth'
import Sidebar from './components/Sidebar'
import Topbar from './components/Topbar'
import Dashboard from './pages/Dashboard'
// Roz ka kaam — admin assign karta hai, employee/admin submit karta hai
import DailyTasks from './pages/DailyTasks'
import LeadMaster from './pages/LeadMaster'
import SpecialGroup from './pages/SpecialGroup'
import Approval from './pages/Approval'
// Client ko bhejne wala customized service brochure
import BrochureStudio from './pages/BrochureStudio'
import BlogStudio from './pages/BlogStudio'
import TeamProfile from './pages/TeamProfile'
import Customer from './pages/Customer'
import Staff from './pages/Staff'
import BdeDesk from './pages/BdeDesk'
import InvoiceMaster from './pages/InvoiceMaster'
import Reports from './pages/Reports'
import WhatsAppAgent from './pages/WhatsAppAgent'
import InternalChat from './pages/InternalChat'
import MetaAds from './pages/MetaAds'
import ReceiveMaster from './pages/ReceiveMaster'
import PaymentMaster from './pages/PaymentMaster'
import BankingMaster from './pages/BankingMaster'
import OwnerPartner from './pages/OwnerPartner'
import Vendor from './pages/Vendor'
import CashBank from './pages/CashBank'
import AccountReports from './pages/AccountReports'
import MasterData from './pages/MasterData'
import ExpenseCategories from './pages/ExpenseCategories'
import OwnerVouchers from './pages/OwnerVouchers'
import MyProfile from './pages/MyProfile'
import TotalCompany from './pages/TotalCompany'
import Appearance, { applyStoredTheme } from './pages/Appearance'
import ActivityLog from './pages/ActivityLog'
import SystemHealth from './pages/SystemHealth'
import UserManagement from './pages/UserManagement'
import WhatsAppButton from './components/WhatsAppButton'
import ErrorBoundary from './components/ErrorBoundary'
import FollowUpReminder from './components/leads/FollowUpReminder'
import IntroOverlay from './components/IntroOverlay'
import BatSwarm from './components/BatSwarm'
import BatmanTheme from './components/BatmanTheme'
import { navMain, navGroups } from './data/mockData'
import { useEffect } from 'react'

const allNav = [...navMain, ...navGroups.flatMap((g) => g.items)]

function Placeholder({ id }) {
  const item = allNav.find((n) => n.id === id)
  const Icon = item?.icon || Construction
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.4 }}
      className="mx-6 mt-2 grid place-items-center"
    >
      <div className="glass-strong glass-sheen flex w-full max-w-xl flex-col items-center rounded-3xl px-8 py-16 text-center">
        <div className="mb-5 grid h-16 w-16 place-items-center rounded-3xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-lg">
          <Icon size={30} strokeWidth={2} />
        </div>
        <h2 className="text-2xl font-extrabold tracking-tight text-slate-800">
          {item?.label}
        </h2>
        <p className="mt-2 max-w-md text-[14px] font-medium text-slate-500">
          Yeh section ready hai design ke liye. Aap iske andar ki details do — jaise ki
          fields, table columns, ya actions — main ise bhi bana dunga. 🚀
        </p>
        <span className="mt-5 inline-flex items-center gap-2 rounded-full bg-amber-500/12 px-4 py-1.5 text-[12.5px] font-bold text-amber-700">
          <Construction size={14} /> Coming soon
        </span>
      </div>
    </motion.div>
  )
}

/* Role ko jo page allowed nahi hai, wahan sidebar ke bahar se bhi na pahunche */
function NoAccess() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="mx-6 mt-2 grid place-items-center"
    >
      <div className="glass-strong glass-sheen flex w-full max-w-xl flex-col items-center rounded-3xl px-8 py-16 text-center">
        <div className="mb-5 grid h-16 w-16 place-items-center rounded-3xl bg-gradient-to-br from-rose-500 to-pink-500 text-white shadow-lg">
          <Lock size={30} strokeWidth={2} />
        </div>
        <h2 className="text-2xl font-extrabold tracking-tight text-slate-800">Access nahi hai</h2>
        <p className="mt-2 max-w-md text-[14px] font-medium text-slate-500">
          Ye section aapke role ke liye available nahi hai. Zarurat ho to admin se access maangiye.
        </p>
      </div>
    </motion.div>
  )
}

export default function App() {
  const { canAccess } = useAuth()
  const [active, setActive] = useState('dashboard')
  const [audience, setAudience] = useState('All Team')
  const [period, setPeriod] = useState('This Month')
  const [refreshing, setRefreshing] = useState(false)
  const [showIntro, setShowIntro] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  useEffect(() => {
    applyStoredTheme()
  }, [])

  const handleRefresh = () => {
    setRefreshing(true)
    setTimeout(() => setRefreshing(false), 1100)
  }

  const renderPage = () => {
    if (active !== 'dashboard' && !canAccess(active)) return <NoAccess />
    switch (active) {
      case 'dashboard':
        return (
          <Dashboard
            audience={audience}
            setAudience={setAudience}
            period={period}
            setPeriod={setPeriod}
            onNavigate={setActive}
          />
        )
      case 'daily-tasks':        return <DailyTasks />
      case 'leads':              return <LeadMaster />
      case 'special-group':      return <SpecialGroup />
      case 'approval':           return <Approval />
      case 'customer':           return <Customer onNavigate={setActive} />
      case 'brochure':           return <BrochureStudio />
      case 'staff':              return <Staff onNavigate={setActive} />
      case 'bde-desk':           return <BdeDesk />
      case 'invoice-master':     return <InvoiceMaster />
      case 'blog-studio':        return <BlogStudio />
      case 'team-profile':       return <TeamProfile />
      case 'whatsapp-agent':     return <WhatsAppAgent />
      case 'internal-chat':      return <InternalChat />
      case 'master-data':        return <MasterData />
      case 'meta-ads':           return <MetaAds />
      case 'reports':            return <Reports />
      case 'receive-master':     return <ReceiveMaster />
      case 'payment-master':     return <PaymentMaster />
      case 'banking-master':     return <BankingMaster />
      case 'owner-partner':      return <OwnerPartner />
      case 'vendor':             return <Vendor />
      case 'cash-bank':          return <CashBank />
      case 'account-reports':    return <AccountReports />
      case 'expense-categories': return <ExpenseCategories />
      case 'owner-vouchers':     return <OwnerVouchers />
      case 'my-profile':         return <MyProfile />
      case 'total-companies':    return <TotalCompany />
      case 'appearance':         return <Appearance />
      case 'activity-log':       return <ActivityLog />
      case 'system-health':      return <SystemHealth />
      case 'user-management':    return <UserManagement />
      default:                   return <Placeholder id={active} />
    }
  }

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden">
      <div className="app-bg" />
      <BatSwarm />

      {/* Batman mode — andar khud check karta hai ki role super-admin hai ya nahi */}
      <BatmanTheme />

      <IntroOverlay isOpen={showIntro} onClose={() => setShowIntro(false)} />

      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <Sidebar
        active={active}
        setActive={(page) => {
          setActive(page)
          setMobileMenuOpen(false)
        }}
        mobileMenuOpen={mobileMenuOpen}
        setMobileMenuOpen={setMobileMenuOpen}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          onRefresh={handleRefresh}
          refreshing={refreshing}
          onNavigate={setActive}
          onPlayIntro={() => setShowIntro(true)}
          mobileMenuOpen={mobileMenuOpen}
          setMobileMenuOpen={setMobileMenuOpen}
        />

        <main className="scroll-area flex-1 overflow-y-auto pt-2">
          <motion.div
            key={active}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          >
            <ErrorBoundary resetKey={active}>
              {renderPage()}
            </ErrorBoundary>
          </motion.div>
        </main>
      </div>

      {active !== 'whatsapp-agent' && <WhatsAppButton />}

      {/* Lead ka follow-up time aate hi pop-up — page koi bhi khula ho. */}
      <FollowUpReminder />
    </div>
  )
}
