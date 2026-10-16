import { useState, useMemo, useEffect, useCallback, useRef } from 'react'
import { motion } from 'motion/react'
import {
  Facebook, LayoutDashboard, Megaphone, PlusCircle, Users, Images, Wallet as WalletIcon,
  RefreshCw, Rocket, UserPlus, Eye, TrendingUp, Sparkles, Settings2, Link2, ArrowRight, BadgeCheck,
} from 'lucide-react'
import CountUp from '../components/CountUp'
import Overview from '../components/meta/Overview'
import Campaigns from '../components/meta/Campaigns'
import AdComposer from '../components/meta/AdComposer'
import Audiences from '../components/meta/Audiences'
import SocialPages from '../components/meta/SocialPages'
import Wallet from '../components/meta/Wallet'
import Settings from '../components/meta/Settings'
import { useCrmUI } from '../context/CrmUI'
import { AD_STATS, CAMPAIGNS, AUDIENCES, POSTS, TRANSACTIONS } from '../data/metaAds'
import {
  loadAccount, saveAccount, loadPages, savePages, fetchAccount, fetchMetaResource,
  fetchCampaignLeads, getMetaError,
} from '../data/metaConfig'
import { useCrmCollection } from '../lib/useCrmCollection'
import { SERVICES } from '../data/leads'

const TABS = [
  { id: 'overview',  label: 'Overview',       icon: LayoutDashboard },
  { id: 'campaigns', label: 'Campaigns',      icon: Megaphone },
  { id: 'create',    label: 'Create Ad',      icon: PlusCircle },
  { id: 'audiences', label: 'Audiences',      icon: Users },
  { id: 'social',    label: 'Pages & Posts',  icon: Images },
  { id: 'wallet',    label: 'Wallet',         icon: WalletIcon },
  { id: 'settings',  label: 'Settings',       icon: Settings2 },
]

// Form ke jo sawaal name/phone/email me map nahi hote (jaise "what would you
// like to improve?") wo notes me chale jaate hain — warna client ka diya jawab
// CRM me kahin dikhta hi nahi.
const MAPPED = new Set([
  'full_name', 'name', 'first_name', 'last_name',
  'phone_number', 'phone', 'mobile_number', 'email', 'city', 'town',
])
const tidy = (s) => String(s || '').replace(/_/g, ' ').trim()
const answersOf = (fields) => Object.entries(fields || {})
  .filter(([k, v]) => !MAPPED.has(k) && String(v || '').trim())
  .map(([k, v]) => `${tidy(k)}: ${tidy(v)}`)
  .join('\n')

export default function MetaAds() {
  const { toast } = useCrmUI()
  const [tab, setTab] = useState('overview')
  const { rows: dbCampaigns, update: updateCampaign, add: addCampaign, remove: removeCampaign } = useCrmCollection('meta_campaigns', CAMPAIGNS)
  const { rows: dbTransactions, add: addTransaction } = useCrmCollection('meta_spend', TRANSACTIONS)
  const { rows: crmLeads, add: addCrmLead, update: updateCrmLead } = useCrmCollection('leads')

  const [metaCampaigns, setMetaCampaigns] = useState([])
  const transactions = Array.isArray(dbTransactions) ? dbTransactions : []

  const campaigns = useMemo(() => {
    const list = [...metaCampaigns]
    const dbRows = Array.isArray(dbCampaigns) ? dbCampaigns : []
    for (const c of dbRows) {
      if (!list.some(m => String(m.id) === String(c.id) || String(m.name).trim().toLowerCase() === String(c.name).trim().toLowerCase())) {
        list.push(c)
      }
    }
    return list
  }, [metaCampaigns, dbCampaigns])

  const [audiences, setAudiences] = useState(AUDIENCES)
  const [posts, setPosts] = useState(POSTS)
  const [account, setAccount] = useState(loadAccount)
  const [connected, setConnected] = useState(loadPages)

  const [stats, setStats] = useState(null)
  const [syncing, setSyncing] = useState(false)

  // Cache the account locally so the page paints instantly next time.
  useEffect(() => { saveAccount(account) }, [account])
  useEffect(() => { savePages(connected) }, [connected])

  // Pull live Meta data. Anything the account can't provide keeps its existing
  // value, so a partial permission set never blanks the screen.
  const syncFromMeta = useCallback(async () => {
    setSyncing(true)
    const [ins, camps, pages, auds, feed] = await Promise.all([
      fetchMetaResource('insights'),
      fetchMetaResource('campaigns'),
      fetchMetaResource('pages'),
      fetchMetaResource('audiences'),
      fetchMetaResource('posts'),
    ])
    if (ins) setStats(ins)
    if (camps?.length) {
      setMetaCampaigns(camps)
    }
    if (pages?.length) setConnected(pages)
    if (auds?.length) setAudiences(auds)
    if (feed?.length) setPosts(feed)
    setSyncing(false)
    return Boolean(ins || camps?.length)
  }, [])

  // The server owns the account (and the token), so refresh from it on open.
  useEffect(() => {
    let alive = true
    fetchAccount()
      .then((acc) => {
        if (!alive) return
        setAccount(acc)
        if (acc.connected && acc.verified) syncFromMeta()
      })
      .catch(() => { /* server na mile to cached values chalte rahenge */ })
    return () => { alive = false }
  }, [syncFromMeta])

  // Pull a campaign's lead-form submissions straight into Lead Master.
  // Skips anything already imported (matched on the Meta lead id).
  const importingRef = useRef(false)
  const importLeads = useCallback(async (c) => {
    // Do click / do tab se import ek saath chal jaata tha aur dono ko wahi
    // purani list dikhti thi — isliye har lead do baar banti thi. Ab ek waqt
    // me ek hi import. (Asli taala server par hai; ye sirf bekaar ka call
    // bachata hai.)
    if (importingRef.current) return
    importingRef.current = true
    try {
      const { leads: rows, note } = await fetchCampaignLeads(c.id)
      if (!rows.length) { toast(note || 'Is campaign me abhi koi lead form submission nahi hai', 'info'); return }
      const existing = new Map((Array.isArray(crmLeads) ? crmLeads : [])
        .filter(l => l.metaLeadId).map(l => [String(l.metaLeadId), l]))
      const today = new Date().toISOString().slice(0, 10)
      let added = 0
      let fixed = 0
      const doneThisRun = new Set()
      for (const r of rows) {
        // Meta ek hi lead do node se de de (ad + page form) to wo rows me do
        // baar aa sakti hai — ek run me ek hi baar banao.
        if (doneThisRun.has(String(r.id))) continue
        doneThisRun.add(String(r.id))
        const old = existing.get(String(r.id))
        if (old) {
          // Pehle import kiye leads me leadBy tha hi nahi — dobara dabane par
          // wo bhar do, warna wo hamesha khaali hi rehte.
          const patch = {}
          if (!old.leadBy) Object.assign(patch, { leadBy: c.name, assignedTo: old.assignedTo || c.name, updatedBy: c.name })
          const ans = answersOf(r.fields)
          if (ans && !old.notes) patch.notes = ans
          if (Object.keys(patch).length) { await updateCrmLead(old.id, patch); fixed++ }
          continue
        }
        await addCrmLead({
          metaLeadId: r.id,
          name: r.name || 'Meta Lead',
          mobile: r.mobile,
          email: r.email || '',
          service: SERVICES[0],
          leadDate: (r.createdAt || '').slice(0, 10) || today,
          followUp: today,
          followUpTime: '12:00:00',
          stage: 'new',
          status: 'Warm',
          source: `Meta · ${c.name}`,
          // Lead campaign se aaya hai, kisi employee se nahi — isliye Lead By me
          // campaign ka hi naam dikhta hai.
          leadBy: c.name,
          assignedTo: c.name,
          updatedBy: c.name,
          notes: answersOf(r.fields),
          amount: 0, packageTotal: 0, registrationNo: '', startDate: '',
        })
        added++
      }
      const msg = added ? `${added} lead CRM me aa gaye ✅` : fixed ? `${fixed} purane lead update ho gaye ✅` : 'Sabhi leads pehle se CRM me hain'
      toast(msg, added || fixed ? 'success' : 'info')
    } catch (e) {
      toast(e.message || 'Leads nahi mile — token check karo', 'error')
    } finally {
      importingRef.current = false
    }
  }, [crmLeads, addCrmLead, updateCrmLead, toast])

  const activeCount = useMemo(() => campaigns.filter((c) => c.status === 'active').length, [campaigns])

  const launchCampaign = (campaign) => {
    addCampaign(campaign)
    setTab('campaigns')
  }

  const boostToCampaign = (post, budget, days) => {
    const campaign = {
      id: 'cmp' + Date.now().toString().slice(-5),
      name: `Boosted: ${post.caption.slice(0, 26)}…`, objective: 'engagement', status: 'active',
      budgetType: 'daily', budget, spend: 0, reach: 0, impressions: 0, clicks: 0,
      ctr: 0, cpc: 0, results: 0, resultType: 'Engagements', cpl: 0, roas: 0,
      platforms: post.page.includes('firstowner.ai') || post.page.includes('firstowner.media') ? ['instagram'] : ['facebook'], page: post.page,
      start: 'Just now', end: `${days} days`, audience: 'Post Engagers', delivery: 'Learning',
    }
    addCampaign(campaign)
  }

  // Live numbers win when Meta has answered; otherwise the saved/placeholder
  // values stay, exactly as before.
  const cards = [
    { id: 'spend',   label: 'Spent This Month', value: stats?.spentThisMonth ?? account.spentThisMonth, prefix: '₹', icon: TrendingUp, grad: 'from-[#1877F2] to-indigo-500', glow: 'rgba(24,119,242,0.32)' },
    { id: 'reach',   label: 'People Reached',   value: stats?.reach ?? AD_STATS.reach,   icon: Eye,        grad: 'from-violet-500 to-purple-500', glow: 'rgba(179,154,99,0.3)' },
    { id: 'leads',   label: 'Leads Generated',  value: stats?.leads ?? AD_STATS.leads,   icon: UserPlus,   grad: 'from-emerald-500 to-teal-500',  glow: 'rgba(53,148,99,0.3)' },
    { id: 'active',  label: 'Active Campaigns', value: activeCount,                      icon: Rocket,     grad: 'from-amber-500 to-orange-500',  glow: 'rgba(245,158,11,0.3)' },
    { id: 'balance', label: 'Wallet Balance',   value: stats?.balance ?? account.balance, prefix: '₹', icon: WalletIcon, grad: 'from-cyan-500 to-sky-500', glow: 'rgba(82,168,146,0.3)' },
  ]

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.4 }} className="space-y-5 px-6 pb-12">
      {/* Heading */}
      <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
        className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="relative grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-[#1877F2] to-violet-500 text-white shadow-lg">
            <Facebook size={24} strokeWidth={2.1} />
            {account.connected && <span className="pulse-dot absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-white bg-emerald-400" />}
          </div>
          <div>
            <h1 className="flex items-center gap-2 text-[22px] font-extrabold tracking-tight text-slate-800">
              Meta <span className="text-gradient">Ads Center</span>
              {account.verified && <BadgeCheck size={18} className="text-[#1877F2]" />}
            </h1>
            <p className="text-[12.5px] font-medium text-slate-500">
              Facebook + Instagram · {account.businessName || 'Apna account connect karo'}{account.adAccountId ? ` · ${account.adAccountId}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <motion.button whileTap={{ scale: 0.94 }} disabled={syncing}
            onClick={async () => {
              if (!account.connected) { toast('Please connect your account in Settings first', 'warn'); return }
              const got = await syncFromMeta()
              toast(got ? 'Latest data synced from Meta 🔄' : (getMetaError() || 'Could not fetch data from Meta — Please verify token in Settings'), got ? 'success' : 'warn')
            }}
            className="glass shine flex items-center gap-2 rounded-2xl px-4 py-2.5 text-[13px] font-bold text-slate-600 hover:text-[#1877F2] transition-colors disabled:opacity-60">
            <RefreshCw size={15} className={syncing ? 'animate-spin' : ''} /> {syncing ? 'Syncing…' : 'Sync'}
          </motion.button>
          <motion.button whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: 0.95 }} onClick={() => setTab('create')}
            className="shine flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#1877F2] to-violet-500 px-5 py-2.5 text-[13px] font-bold text-white shadow-lg"
            style={{ boxShadow: '0 10px 26px rgba(24,119,242,0.4)' }}>
            <Sparkles size={16} strokeWidth={2.3} /> Create Ad
          </motion.button>
        </div>
      </motion.div>

      {/* Not-connected banner */}
      {!account.connected && (
        <motion.button
          initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} whileHover={{ y: -2 }} onClick={() => setTab('settings')}
          className="glass-strong glass-sheen depth-1 flex w-full flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300/50 bg-amber-50/40 px-5 py-3.5 text-left"
        >
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-md"><Link2 size={18} /></div>
            <div>
              <p className="text-[13.5px] font-extrabold text-slate-800">Apna Meta account abhi connect nahi hua</p>
              <p className="text-[12px] font-medium text-slate-500">Ad Account ID + Access Token daal ke apna asli account jodo — abhi demo data dikh raha hai.</p>
            </div>
          </div>
          <span className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-2 text-[12.5px] font-bold text-white shadow-md">
            Connect Now <ArrowRight size={14} />
          </span>
        </motion.button>
      )}

      {/* Stat cards */}
      <div className="scene grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
        {cards.map((c, i) => {
          const Icon = c.icon
          return (
            <motion.div key={c.id} initial={{ opacity: 0, y: 20, rotateX: -10 }} animate={{ opacity: 1, y: 0, rotateX: 0 }}
              transition={{ duration: 0.5, delay: i * 0.06 }} whileHover={{ y: -5, z: 28 }} style={{ transformStyle: 'preserve-3d' }}
              className="glass shine glass-sheen depth-1 group relative overflow-hidden rounded-3xl p-4">
              <div className="pointer-events-none absolute -right-6 -top-8 h-24 w-24 rounded-full opacity-60 blur-2xl" style={{ background: c.glow }} />
              <div className="flex items-start justify-between">
                <p className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-slate-400">{c.label}</p>
                <div className={`grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br ${c.grad} text-white shadow-sm`}><Icon size={15} strokeWidth={2.2} /></div>
              </div>
              <div className="mt-2.5 text-[22px] font-extrabold leading-none tracking-tight text-slate-800">
                <CountUp value={c.value} prefix={c.prefix || ''} />
              </div>
            </motion.div>
          )
        })}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2.5">
        {TABS.map((t) => {
          const Icon = t.icon
          const active = tab === t.id
          const badge = t.id === 'campaigns' ? campaigns.length : null
          return (
            <motion.button key={t.id} whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }} onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 rounded-2xl px-5 py-2.5 text-[13.5px] font-bold transition-colors ${active ? 'bg-gradient-to-r from-[#1877F2] to-violet-500 text-white shadow-lg' : 'glass text-slate-600 hover:text-[#1877F2]'}`}
              style={active ? { boxShadow: '0 10px 26px rgba(24,119,242,0.4)' } : undefined}>
              <Icon size={16} /> {t.label}
              {badge !== null && <span className={`rounded-md px-1.5 text-[10.5px] ${active ? 'bg-white/25' : 'bg-slate-400/15 text-slate-500'}`}>{badge}</span>}
            </motion.button>
          )
        })}
      </div>

      {/* Tab content (keyed wrapper — no freeze) */}
      <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}>
        {tab === 'overview' ? (
          <Overview account={account} stats={stats} onGoTab={setTab} />
        ) : tab === 'campaigns' ? (
          <Campaigns campaigns={campaigns} updateCampaign={updateCampaign} addCampaign={addCampaign} removeCampaign={removeCampaign} onCreate={() => setTab('create')} onImportLeads={importLeads} />
        ) : tab === 'create' ? (
          <AdComposer audiences={audiences} connected={connected} onLaunch={launchCampaign} />
        ) : tab === 'audiences' ? (
          <Audiences audiences={audiences} setAudiences={setAudiences} />
        ) : tab === 'social' ? (
          <SocialPages connected={connected} posts={posts} setPosts={setPosts} onBoost={boostToCampaign} onManage={() => setTab('settings')} />
        ) : tab === 'wallet' ? (
          <Wallet account={account} setAccount={setAccount} transactions={transactions} addTransaction={addTransaction} />
        ) : (
          <Settings account={account} setAccount={setAccount} connected={connected} setConnected={setConnected} />
        )}
      </motion.div>
    </motion.div>
  )
}
