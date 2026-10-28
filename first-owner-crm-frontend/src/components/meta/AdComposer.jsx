import { useState, useMemo, useEffect, useRef, useCallback } from 'react'
import { motion } from 'motion/react'
import {
  UserPlus, MessageCircle, MousePointerClick, Megaphone, Heart, ShoppingBag,
  Target, Users, Wallet, Sparkles, Image as ImageIcon, Type, AlignLeft, MousePointer2,
  Rocket, Smartphone, Eye, TrendingUp, Facebook, Instagram, CirclePlay, CheckCircle2,
  UploadCloud, FolderOpen, Film, Loader2, X,
} from 'lucide-react'
import Tilt3D from '../Tilt3D'
import AdPreview from './AdPreview'
import MediaLibrary from './MediaLibrary'
import { useCrmUI } from '../../context/CrmUI'
import { useAuth } from '../../context/Auth'
import { compactINR, formatINR } from '../../lib/format'
import { listMedia, uploadMedia, mediaSrc, prettySize } from '../../lib/mediaApi'
import { OBJECTIVES, CTAS, AUDIENCES, CONNECTED } from '../../data/metaAds'
import Select from '../ui/Select'

const OBJ_ICONS = { UserPlus, MessageCircle, MousePointerClick, Megaphone, Heart, ShoppingBag }
const OBJ_COLORS = {
  indigo: 'from-indigo-500 to-violet-500', emerald: 'from-emerald-500 to-teal-500', sky: 'from-sky-500 to-cyan-500',
  violet: 'from-violet-500 to-purple-500', rose: 'from-rose-500 to-pink-500', amber: 'from-amber-500 to-orange-500',
}

const DEVICES = [
  { id: 'facebook', label: 'Facebook', icon: Facebook },
  { id: 'instagram', label: 'Instagram', icon: Instagram },
  { id: 'story', label: 'Story', icon: CirclePlay },
]

function Section({ n, icon: Icon, title, children }) {
  return (
    <div className="glass-strong glass-sheen depth-1 rounded-3xl p-5">
      <div className="mb-3.5 flex items-center gap-2.5">
        <div className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-[#1877F2] to-indigo-500 text-white shadow-sm"><Icon size={15} strokeWidth={2.2} /></div>
        <h3 className="text-[14px] font-extrabold tracking-tight text-slate-800"><span className="text-slate-400">{n}.</span> {title}</h3>
      </div>
      {children}
    </div>
  )
}

// Server se aayi media row ko creative ke shape me badlo. AdPreview `url` dekh
// kar asli photo/video render karta hai.
const toCreative = (m) => ({
  id: m.id,
  kind: m.kind,
  url: mediaSrc(m.url),
  name: m.name,
  size: m.size,
  label: m.name,
  gradient: 'from-slate-700 to-slate-900',
})

export default function AdComposer({ audiences = [], connected = [], onLaunch }) {
  const { toast } = useCrmUI()
  const { currentUser } = useAuth()
  const [objective, setObjective] = useState('leads')
  const [name, setName] = useState('Website Development — Lead Gen')

  const effectiveAudiences = useMemo(() => (audiences && audiences.length ? audiences : AUDIENCES), [audiences])
  const effectiveConnected = useMemo(() => (connected && connected.length ? connected : CONNECTED), [connected])

  const [audMode, setAudMode] = useState('saved')
  const [location, setLocation] = useState('India (All Metro & Tier 1/2 Cities)')
  const [customLocation, setCustomLocation] = useState('')
  const [minAge, setMinAge] = useState(24)
  const [maxAge, setMaxAge] = useState(55)
  const [gender, setGender] = useState('All')
  const [selectedInterests, setSelectedInterests] = useState([
    'Entrepreneurship', 'Small Business Owners', 'Web Development', 'Digital Marketing'
  ])

  const ALL_INTERESTS = [
    'Entrepreneurship', 'Small Business Owners', 'Digital Marketing', 'Web Development',
    'Real Estate & Construction', 'Retail & E-commerce', 'Medical & Clinics',
    'Financial Services', 'Manufacturing & Industrial', 'CEO, Founders & Directors',
    'IT & SaaS Solutions', 'Local Services & Agencies'
  ]

  const toggleInterest = (interest) => {
    setSelectedInterests((prev) =>
      prev.includes(interest) ? prev.filter((i) => i !== interest) : [...prev, interest]
    )
  }

  const [audienceId, setAudienceId] = useState(effectiveAudiences[0]?.id || '')
  const [page, setPage] = useState(effectiveConnected[0]?.name || 'First Owner Tech')

  useEffect(() => {
    if (!audienceId && effectiveAudiences[0]?.id) setAudienceId(effectiveAudiences[0].id)
    if (!page && effectiveConnected[0]?.name) setPage(effectiveConnected[0].name)
  }, [effectiveAudiences, effectiveConnected, audienceId, page])

  const [budgetType, setBudgetType] = useState('daily')
  const [budget, setBudget] = useState(800)
  const [days, setDays] = useState(7)
  const [primaryText, setPrimaryText] = useState('Aapke business ki website abhi tak nahi bani? 🚀 First Owner Media se paayein fast, SEO-ready website + WhatsApp lead system — 3 hafte me live. Free demo book karein!')
  const [headline, setHeadline] = useState('Business Website in 3 Weeks')
  const [description, setDescription] = useState('Starting @ ₹24,999 · First Owner Media')
  const [cta, setCta] = useState('Get Quote')
  const [creative, setCreative] = useState({ name: 'Default Creative', url: '' })
  const [device, setDevice] = useState('facebook')
  const [launching, setLaunching] = useState(false)

  /* ---- Media: server ki library (uploads/ folder) ---- */
  const [library, setLibrary] = useState([])
  const [pickerOpen, setPickerOpen] = useState(false)
  const [uploading, setUploading] = useState(false)
  const fileRef = useRef(null)

  const refreshLibrary = useCallback(() => {
    listMedia()
      .then((rows) => {
        setLibrary(rows)
        setCreative((c) => (c.id && !rows.some((r) => r.id === c.id) ? { name: 'Default Creative', url: '' } : c))
      })
      .catch(() => {})
  }, [])
  useEffect(() => { refreshLibrary() }, [refreshLibrary])

  const quickUpload = async (files) => {
    const list = Array.from(files || [])
    if (!list.length) return
    setUploading(true)
    try {
      const { media, errors } = await uploadMedia(list, {
        uploadedBy: currentUser?.name || currentUser?.username || '',
        folder: 'Meta Ads',
      })
      setLibrary((s) => [...media, ...s])
      if (media[0]) setCreative(toCreative(media[0]))
      if (media.length) toast(`${media.length} file(s) uploaded successfully ✅`, 'success')
      errors?.forEach((err) => toast(err, 'warn'))
    } catch (e) {
      toast(e.message || 'Upload failed', 'error')
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const igPage = effectiveConnected.find((c) => c.type === 'instagram')
  const ad = {
    page, handle: device === 'facebook' ? page : (igPage?.handle || 'firstowner.media'),
    primaryText, headline, description, cta, creative,
  }

  const est = useMemo(() => {
    const daily = budgetType === 'daily' ? budget : Math.round(budget / Math.max(1, days))
    return {
      daily,
      reachLow: Math.round(daily * 42), reachHigh: Math.round(daily * 70),
      resLow: Math.max(1, Math.round(daily / 72)), resHigh: Math.max(2, Math.round(daily / 44)),
    }
  }, [budget, budgetType, days])

  const obj = OBJECTIVES.find((o) => o.id === objective) || OBJECTIVES[0]

  const launch = () => {
    if (!name.trim()) { toast('Please enter campaign name', 'warn'); return }
    setLaunching(true)
    const aud = audMode === 'saved'
      ? (effectiveAudiences.find((a) => a.id === audienceId) || effectiveAudiences[0])
      : { name: `Custom: ${selectedInterests.slice(0, 2).join(', ')} (${location})` }
    const platforms = device === 'facebook' ? ['facebook'] : device === 'instagram' ? ['instagram'] : ['facebook', 'instagram']
    const campaign = {
      id: 'cmp' + Date.now().toString().slice(-5),
      name: name || 'Custom Campaign', objective: objective, status: 'active',
      budgetType, budget, spend: 0, reach: 0, impressions: 0, clicks: 0,
      ctr: 0, cpc: 0, results: 0, resultType: obj.result, cpl: 0, roas: 0,
      platforms, page,
      start: 'Just now', end: budgetType === 'lifetime' ? `${days} days` : 'Ongoing',
      audience: aud?.name || 'Custom', delivery: 'Learning',
    }
    setTimeout(() => {
      setLaunching(false)
      onLaunch?.(campaign)
      toast(`"${name}" is now LIVE 🚀 — Ads delivering`, 'success')
    }, 900)
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
      <div className="space-y-4">
        <Section n={1} icon={Target} title="Objective — what do you want?">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {OBJECTIVES.map((o) => {
              const Icon = OBJ_ICONS[o.icon] || Target
              const active = objective === o.id
              return (
                <motion.button key={o.id} whileHover={{ y: -3 }} whileTap={{ scale: 0.97 }} onClick={() => setObjective(o.id)}
                  className={`relative overflow-hidden rounded-2xl border-2 p-3 text-left transition-all ${active ? 'border-[#1877F2] bg-[#1877F2]/6' : 'border-transparent glass hover:bg-white/60'}`}>
                  <div className={`grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br ${OBJ_COLORS[o.color]} text-white shadow-sm`}><Icon size={15} strokeWidth={2.2} /></div>
                  <p className="mt-2 text-[12.5px] font-extrabold text-slate-800">{o.label}</p>
                  <p className="mt-0.5 text-[10.5px] font-medium leading-tight text-slate-400 line-clamp-2">{o.desc}</p>
                  {active && <CheckCircle2 size={16} className="absolute right-2 top-2 text-[#1877F2]" />}
                </motion.button>
              )
            })}
          </div>
        </Section>

        <Section n={2} icon={Users} title="Audience &amp; Page (Meta Ads Manager Targeting)">
          <div className="space-y-3.5">
            <div>
              <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-500">Campaign Name</label>
              <div className="field flex items-center rounded-xl px-3 py-2.5">
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Website Development — Lead Gen"
                  className="w-full bg-transparent text-[13.5px] font-semibold text-slate-700 placeholder:text-slate-400 focus:outline-none" />
              </div>
            </div>

            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Audience Targeting Mode</label>
                <div className="flex gap-1 rounded-xl bg-slate-500/10 p-1">
                  <button type="button" onClick={() => setAudMode('saved')}
                    className={`rounded-lg px-2.5 py-1 text-[11.5px] font-bold transition-all ${audMode === 'saved' ? 'bg-[#1877F2] text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}>
                    🎯 Saved / Custom
                  </button>
                  <button type="button" onClick={() => setAudMode('custom')}
                    className={`rounded-lg px-2.5 py-1 text-[11.5px] font-bold transition-all ${audMode === 'custom' ? 'bg-[#1877F2] text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}>
                    ⚙️ Detailed Targeting
                  </button>
                </div>
              </div>

              {audMode === 'saved' ? (
                <div className="space-y-2">
                  <div className="field flex items-center rounded-xl px-3 py-2.5">
                    <Select value={audienceId} onChange={(e) => setAudienceId(e.target.value)} className="w-full bg-transparent text-[13px] font-semibold text-slate-700 focus:outline-none">
                      {effectiveAudiences.map((a) => <option key={a.id} value={a.id}>{a.name} · {compactINR(a.size)} Reach</option>)}
                    </Select>
                  </div>
                  {(() => {
                    const sel = effectiveAudiences.find((a) => a.id === audienceId) || effectiveAudiences[0]
                    if (!sel) return null
                    return (
                      <div className="rounded-2xl bg-slate-500/6 p-3 text-[12px] border border-slate-200/60">
                        <div className="flex items-center justify-between">
                          <span className="font-extrabold text-slate-800">{sel.name}</span>
                          <span className="rounded-full bg-[#1877F2]/10 px-2.5 py-0.5 font-bold text-[#1877F2] text-[10.5px] uppercase">{sel.type || 'Custom'}</span>
                        </div>
                        <p className="mt-1 text-slate-500 font-medium text-[11px]">{sel.desc}</p>
                        <div className="mt-2 flex flex-wrap gap-1.5 text-[10.5px] font-bold text-slate-600">
                          <span className="rounded-lg bg-white px-2 py-1 shadow-xs border border-slate-200">📍 {sel.location || 'India'}</span>
                          <span className="rounded-lg bg-white px-2 py-1 shadow-xs border border-slate-200">👥 Age: {sel.age || '18-65'}</span>
                          <span className="rounded-lg bg-white px-2 py-1 shadow-xs border border-slate-200">⚡ Reach: {compactINR(sel.size)}</span>
                        </div>
                      </div>
                    )
                  })()}
                </div>
              ) : (
                <div className="space-y-3 rounded-2xl bg-slate-500/6 p-3.5 border border-slate-200/80">
                  <div>
                    <label className="mb-1 block text-[10.5px] font-bold uppercase tracking-wide text-slate-500">📍 Target Location (Meta Ads Options)</label>
                    <div className="field flex items-center rounded-xl px-3 py-2">
                      <Select value={location} onChange={(e) => setLocation(e.target.value)} className="w-full bg-transparent text-[12.5px] font-semibold text-slate-700 focus:outline-none">
                        <optgroup label="🌐 Global & Countrywide">
                          <option value="India (All Metro & Tier 1/2 Cities)">India (All Metro &amp; Tier 1/2 Cities)</option>
                          <option value="India (All India - Nationwide)">India (All India - Nationwide)</option>
                          <option value="Worldwide / Global Target">Worldwide / Global Target</option>
                          <option value="USA & Canada">USA &amp; Canada</option>
                          <option value="UAE & Middle East (Dubai, Abu Dhabi, Saudi)">UAE &amp; Middle East (Dubai, Abu Dhabi, Saudi)</option>
                          <option value="Southeast Asia (Singapore, Malaysia, Thailand)">Southeast Asia (Singapore, Malaysia, Thailand)</option>
                          <option value="United Kingdom & Europe">United Kingdom &amp; Europe</option>
                        </optgroup>
                        <optgroup label="📌 Zones & Regions">
                          <option value="Top Metro Cities (Mumbai, Delhi, Blr, Hyd, Ahem, Pune, Chennai, Kol)">Top Metro Cities (Mumbai, Delhi, Blr, Hyd, Ahem, Pune, Chennai, Kol)</option>
                          <option value="West India (Gujarat, Maharashtra, Goa)">West India (Gujarat, Maharashtra, Goa)</option>
                          <option value="North India (Delhi NCR, Punjab, Haryana, UP, Rajasthan)">North India (Delhi NCR, Punjab, Haryana, UP, Rajasthan)</option>
                          <option value="South India (Bangalore, Hyderabad, Chennai, Kerala)">South India (Bangalore, Hyderabad, Chennai, Kerala)</option>
                          <option value="East & North-East India (Kolkata, Assam, Odisha, Bihar)">East &amp; North-East India (Kolkata, Assam, Odisha, Bihar)</option>
                          <option value="Central India (MP, Chhattisgarh)">Central India (MP, Chhattisgarh)</option>
                        </optgroup>
                        <optgroup label="🏢 States">
                          <option value="Gujarat (All Major Hubs)">Gujarat (All Major Hubs)</option>
                          <option value="Maharashtra (All Commercial Hubs)">Maharashtra (All Commercial Hubs)</option>
                          <option value="Delhi NCR Region (Delhi, Gurgaon, Noida, Ghaziabad, Faridabad)">Delhi NCR Region (Delhi, Gurgaon, Noida, Ghaziabad, Faridabad)</option>
                          <option value="Karnataka (Bangalore, Mysore, Hubli)">Karnataka (Bangalore, Mysore, Hubli)</option>
                          <option value="Telangana & AP (Hyderabad, Vizag, Vijayawada)">Telangana &amp; AP (Hyderabad, Vizag, Vijayawada)</option>
                          <option value="Tamil Nadu (Chennai, Coimbatore, Madurai)">Tamil Nadu (Chennai, Coimbatore, Madurai)</option>
                          <option value="Uttar Pradesh (Lucknow, Kanpur, Noida, Varanasi)">Uttar Pradesh (Lucknow, Kanpur, Noida, Varanasi)</option>
                          <option value="Rajasthan (Jaipur, Jodhpur, Udaipur, Kota)">Rajasthan (Jaipur, Jodhpur, Udaipur, Kota)</option>
                          <option value="Punjab & Chandigarh (Ludhiana, Amritsar, Mohali)">Punjab &amp; Chandigarh (Ludhiana, Amritsar, Mohali)</option>
                          <option value="West Bengal (Kolkata, Siliguri, Asansol)">West Bengal (Kolkata, Siliguri, Asansol)</option>
                          <option value="Madhya Pradesh (Indore, Bhopal, Gwalior)">Madhya Pradesh (Indore, Bhopal, Gwalior)</option>
                          <option value="Bihar & Jharkhand (Patna, Ranchi, Jamshedpur)">Bihar &amp; Jharkhand (Patna, Ranchi, Jamshedpur)</option>
                          <option value="Kerala (Kochi, Thiruvananthapuram)">Kerala (Kochi, Thiruvananthapuram)</option>
                        </optgroup>
                        <optgroup label="🏙️ Specific Cities">
                          <option value="Mumbai & Thane (MMR)">Mumbai &amp; Thane (MMR)</option>
                          <option value="Delhi / New Delhi">Delhi / New Delhi</option>
                          <option value="Bangalore (Bengaluru)">Bangalore (Bengaluru)</option>
                          <option value="Hyderabad">Hyderabad</option>
                          <option value="Ahmedabad & Gandhinagar">Ahmedabad &amp; Gandhinagar</option>
                          <option value="Surat">Surat</option>
                          <option value="Pune">Pune</option>
                          <option value="Chennai">Chennai</option>
                          <option value="Kolkata">Kolkata</option>
                          <option value="Jaipur">Jaipur</option>
                          <option value="Lucknow">Lucknow</option>
                          <option value="Chandigarh">Chandigarh</option>
                          <option value="Indore">Indore</option>
                          <option value="Vadodara">Vadodara</option>
                          <option value="Gurgaon (Gurugram)">Gurgaon (Gurugram)</option>
                          <option value="Noida / Greater Noida">Noida / Greater Noida</option>
                          <option value="Rajkot">Rajkot</option>
                          <option value="Nagpur">Nagpur</option>
                        </optgroup>
                        <optgroup label="✍️ Custom / Specific">
                          <option value="Custom Location / Pincode...">Custom Location / Pincode...</option>
                        </optgroup>
                      </Select>
                    </div>
                    {location === 'Custom Location / Pincode...' && (
                      <div className="mt-2 field flex items-center rounded-xl px-3 py-2">
                        <input
                          type="text"
                          value={customLocation}
                          onChange={(e) => setCustomLocation(e.target.value)}
                          placeholder="Type City, State, Country or Pincode (e.g. Surat, 395007)..."
                          className="w-full bg-transparent text-[12.5px] font-semibold text-slate-700 focus:outline-none"
                        />
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-[10.5px] font-bold uppercase tracking-wide text-slate-500">👥 Age Range</label>
                      <div className="flex items-center gap-1.5">
                        <input type="number" min={18} max={maxAge - 1} value={minAge} onChange={(e) => setMinAge(Number(e.target.value))}
                          className="field w-14 rounded-xl p-2 text-center text-[12px] font-bold text-slate-800" />
                        <span className="text-slate-400 font-bold text-[11px]">to</span>
                        <input type="number" min={minAge + 1} max={65} value={maxAge} onChange={(e) => setMaxAge(Number(e.target.value))}
                          className="field w-14 rounded-xl p-2 text-center text-[12px] font-bold text-slate-800" />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block text-[10.5px] font-bold uppercase tracking-wide text-slate-500">🚻 Gender</label>
                      <div className="flex gap-1 rounded-xl bg-slate-200/50 p-1">
                        {['All', 'Men', 'Women'].map((g) => (
                          <button type="button" key={g} onClick={() => setGender(g)}
                            className={`flex-1 rounded-lg py-1 text-[11px] font-bold transition-all ${gender === g ? 'bg-white text-[#1877F2] shadow-xs' : 'text-slate-500'}`}>
                            {g}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-[10.5px] font-bold uppercase tracking-wide text-slate-500">💡 Detailed Interests &amp; Behaviors</label>
                    <div className="flex flex-wrap gap-1.5">
                      {ALL_INTERESTS.map((interest) => {
                        const active = selectedInterests.includes(interest)
                        return (
                          <button type="button" key={interest} onClick={() => toggleInterest(interest)}
                            className={`flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11.5px] font-semibold transition-all ${active ? 'bg-[#1877F2] text-white shadow-xs' : 'bg-white text-slate-600 border border-slate-200 hover:border-[#1877F2]/40'}`}>
                            {active ? '✓' : '+'} {interest}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-500">Publish From Page (Meta Social Account)</label>
              <div className="field flex items-center rounded-xl px-3 py-2.5">
                <Select value={page} onChange={(e) => setPage(e.target.value)} className="w-full bg-transparent text-[13px] font-semibold text-slate-700 focus:outline-none">
                  {effectiveConnected.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.type === 'instagram' ? '📸' : '📘'} {c.name} ({c.handle ? `@${c.handle}` : 'Meta Page'})
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          </div>
        </Section>

        <Section n={3} icon={Wallet} title="Budget &amp; Schedule">
          <div className="mb-3 flex gap-2">
            {['daily', 'lifetime'].map((t) => (
              <button key={t} onClick={() => setBudgetType(t)}
                className={`flex-1 rounded-xl px-3 py-2 text-[12.5px] font-bold capitalize transition-all ${budgetType === t ? 'bg-gradient-to-r from-[#1877F2] to-indigo-500 text-white shadow-md' : 'glass text-slate-500 hover:text-slate-700'}`}>
                {t} budget
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-bold text-slate-500">{budgetType === 'daily' ? 'Per day' : 'Total'} budget</span>
            <span className="text-[20px] font-extrabold text-[#1877F2] tnum">₹{formatINR(budget)}</span>
          </div>
          <input type="range" min={budgetType === 'daily' ? 100 : 3000} max={budgetType === 'daily' ? 5000 : 100000}
            step={budgetType === 'daily' ? 50 : 1000} value={budget} onChange={(e) => setBudget(Number(e.target.value))}
            className="mt-1 w-full accent-[#1877F2]" />
          {budgetType === 'lifetime' && (
            <div className="mt-3 flex items-center justify-between">
              <span className="text-[12px] font-bold text-slate-500">Run for</span>
              <div className="flex items-center gap-2">
                {[3, 7, 14, 30].map((d) => (
                  <button key={d} onClick={() => setDays(d)}
                    className={`rounded-lg px-3 py-1.5 text-[12px] font-bold transition-all ${days === d ? 'bg-[#1877F2] text-white' : 'glass text-slate-500'}`}>{d}d</button>
                ))}
              </div>
            </div>
          )}
        </Section>

        {/* Creative */}
        <Section n={4} icon={Sparkles} title="Ad Creative">
          <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500"><ImageIcon size={12} /> Media</label>

          {/* Server ki photos & videos — upload karo ya library se chuno */}
          <input ref={fileRef} type="file" multiple accept="image/*,video/*" className="hidden"
            onChange={(e) => quickUpload(e.target.files)} />
          <div
            className="mb-3 flex flex-wrap items-center gap-2 rounded-2xl border-2 border-dashed border-slate-300/70 p-2.5 transition-colors hover:border-[#1877F2]/60"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); quickUpload(e.dataTransfer.files) }}
          >
            <button onClick={() => fileRef.current?.click()} disabled={uploading}
              className="grid h-14 w-14 place-items-center gap-0.5 rounded-2xl bg-gradient-to-br from-[#1877F2] to-violet-500 text-white shadow-md transition-transform hover:scale-105 disabled:opacity-60">
              {uploading ? <Loader2 size={17} className="animate-spin" /> : <UploadCloud size={17} strokeWidth={2.3} />}
              <span className="text-[8.5px] font-extrabold uppercase tracking-wide">{uploading ? 'Wait' : 'Upload'}</span>
            </button>

            <button onClick={() => setPickerOpen(true)}
              className="grid h-14 w-14 place-items-center gap-0.5 rounded-2xl bg-slate-500/10 text-slate-600 ring-1 ring-slate-300/70 transition-all hover:scale-105 hover:text-[#1877F2]">
              <FolderOpen size={17} strokeWidth={2.2} />
              <span className="text-[8.5px] font-extrabold uppercase tracking-wide">Library</span>
            </button>

            {/* Recent server media — ek click me select */}
            {library.slice(0, 6).map((m) => {
              const active = creative.id === m.id
              return (
                <button key={m.id} onClick={() => setCreative(toCreative(m))} title={`${m.name} · ${prettySize(m.size)}`}
                  className={`relative h-14 w-14 overflow-hidden rounded-2xl bg-slate-200 shadow-md ring-2 transition-all ${active ? 'scale-105 ring-[#1877F2]' : 'ring-transparent opacity-85 hover:opacity-100'}`}>
                  {m.kind === 'video' ? (
                    <>
                      <video src={mediaSrc(m.url)} preload="metadata" muted playsInline className="h-full w-full object-cover" />
                      <span className="absolute bottom-0.5 right-0.5 grid h-4 w-4 place-items-center rounded bg-slate-900/75 text-white"><Film size={9} /></span>
                    </>
                  ) : (
                    <img src={mediaSrc(m.url)} alt={m.name} loading="lazy" className="h-full w-full object-cover" />
                  )}
                  {active && <span className="absolute inset-0 ring-2 ring-inset ring-[#1877F2]" />}
                </button>
              )
            })}

            {library.length > 6 && (
              <button onClick={() => setPickerOpen(true)}
                className="grid h-14 w-14 place-items-center rounded-2xl bg-slate-500/8 text-[12px] font-extrabold text-slate-500 ring-1 ring-slate-300/70 transition-colors hover:text-[#1877F2]">
                +{library.length - 6}
              </button>
            )}

            {!library.length && !uploading && (
              <p className="px-1 text-[11.5px] font-semibold leading-tight text-slate-400">
                Drag a photo/video here or click <span className="text-[#1877F2]">Upload</span> —<br />
                files are saved on the server and visible on every device.
              </p>
            )}
          </div>

          {/* Kaunsa media chuna hua hai */}
          {creative.url && (
            <div className="mb-3 flex items-center gap-2.5 rounded-xl bg-[#1877F2]/8 px-3 py-2">
              {creative.kind === 'video'
                ? <Film size={14} className="shrink-0 text-[#1877F2]" />
                : <ImageIcon size={14} className="shrink-0 text-[#1877F2]" />}
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12px] font-extrabold text-slate-700">{creative.name}</p>
                <p className="text-[10.5px] font-semibold text-slate-400">
                  {creative.kind === 'video' ? 'Video' : 'Photo'} · {prettySize(creative.size)} · saved on server
                </p>
              </div>
              <button onClick={() => setCreative({ name: 'Default Creative', url: '' })} title="Media hatao"
                className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-rose-500/10 hover:text-rose-500">
                <X size={14} />
              </button>
            </div>
          )}

          <div className="space-y-3">
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500"><AlignLeft size={12} /> Primary Text</label>
              <div className="field rounded-xl px-3 py-2.5">
                <textarea value={primaryText} onChange={(e) => setPrimaryText(e.target.value)} rows={3}
                  className="w-full resize-none bg-transparent text-[12.5px] font-medium leading-relaxed text-slate-700 focus:outline-none" />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500"><Type size={12} /> Headline</label>
                <div className="field flex items-center rounded-xl px-3 py-2.5">
                  <input value={headline} onChange={(e) => setHeadline(e.target.value)} className="w-full bg-transparent text-[13px] font-semibold text-slate-700 focus:outline-none" />
                </div>
              </div>
              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500"><MousePointer2 size={12} /> Call To Action</label>
                <div className="field flex items-center rounded-xl px-3 py-2.5">
                  <Select value={cta} onChange={(e) => setCta(e.target.value)} className="w-full bg-transparent text-[13px] font-semibold text-slate-700 focus:outline-none">
                    {CTAS.map((c) => <option key={c} value={c}>{c}</option>)}
                  </Select>
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500"><AlignLeft size={12} /> Description</label>
                <div className="field flex items-center rounded-xl px-3 py-2.5">
                  <input value={description} onChange={(e) => setDescription(e.target.value)} className="w-full bg-transparent text-[13px] font-semibold text-slate-700 focus:outline-none" />
                </div>
              </div>
            </div>
          </div>
        </Section>
      </div>

      {/* ---------------- Live preview (sticky) ---------------- */}
      <div className="lg:sticky lg:top-4 lg:self-start">
        <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.5 }}
          className="glass-strong glass-sheen depth-2 rounded-3xl p-5">
          <div className="mb-3 flex items-center gap-2">
            <Smartphone size={16} className="text-[#1877F2]" />
            <h3 className="text-[13.5px] font-extrabold tracking-tight text-slate-800">Live Preview</h3>
          </div>

          {/* device switch */}
          <div className="mb-4 flex gap-1.5 rounded-2xl bg-slate-500/8 p-1">
            {DEVICES.map((d) => {
              const Icon = d.icon
              const active = device === d.id
              return (
                <button key={d.id} onClick={() => setDevice(d.id)}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 text-[11.5px] font-bold transition-all ${active ? 'bg-white text-[#1877F2] shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
                  <Icon size={13} /> {d.label}
                </button>
              )
            })}
          </div>

          {/* phone */}
          <div className="scene grid place-items-center py-1">
            <Tilt3D max={7} lift={14} className="w-[248px]">
              <motion.div
                key={device}
                initial={{ opacity: 0, y: 12, rotateX: -6 }} animate={{ opacity: 1, y: 0, rotateX: 0 }}
                transition={{ duration: 0.4 }}
                className="relative h-[500px] w-[248px] overflow-hidden rounded-[2.2rem] border-[7px] border-slate-900 bg-black shadow-2xl"
                style={{ boxShadow: '0 30px 60px rgba(26,26,21,0.35)' }}
              >
                {/* notch */}
                <div className="absolute left-1/2 top-0 z-20 h-5 w-24 -translate-x-1/2 rounded-b-2xl bg-slate-900" />
                <div className="scroll-area h-full w-full overflow-y-auto bg-white">
                  <AdPreview device={device} ad={ad} />
                </div>
              </motion.div>
            </Tilt3D>
          </div>

          {/* estimated results */}
          <div className="mt-4 rounded-2xl bg-gradient-to-br from-[#1877F2]/8 to-violet-500/8 p-4">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500"><TrendingUp size={12} /> Estimated Daily Results</p>
            <div className="mt-2.5 grid grid-cols-2 gap-3">
              <div>
                <p className="flex items-center gap-1 text-[11px] font-bold text-slate-400"><Eye size={12} /> Reach</p>
                <p className="text-[16px] font-extrabold text-slate-800 tnum">{compactINR(est.reachLow)}–{compactINR(est.reachHigh)}</p>
              </div>
              <div>
                <p className="flex items-center gap-1 text-[11px] font-bold text-slate-400"><Target size={12} /> {obj.result}</p>
                <p className="text-[16px] font-extrabold text-emerald-600 tnum">{est.resLow}–{est.resHigh}</p>
              </div>
            </div>
          </div>

          {/* launch */}
          <motion.button whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: 0.96 }} disabled={launching} onClick={launch}
            className="shine mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#1877F2] to-violet-500 py-3.5 text-[14px] font-extrabold text-white shadow-lg disabled:opacity-70"
            style={{ boxShadow: '0 12px 30px rgba(24,119,242,0.45)' }}>
            {launching ? <><motion.span animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 0.8, ease: 'linear' }}><Rocket size={17} /></motion.span> Publishing…</> : <><Rocket size={17} strokeWidth={2.3} /> Publish &amp; Go Live</>}
          </motion.button>
          <p className="mt-2 text-center text-[11px] font-medium text-slate-400">Ad review takes ~15 min · then goes LIVE automatically</p>
        </motion.div>
      </div>

      {/* Server ki poori media library */}
      <MediaLibrary
        open={pickerOpen}
        onClose={() => { setPickerOpen(false); refreshLibrary() }}
        onSelect={(m) => setCreative(toCreative(m))}
        selectedId={creative.id || ''}
        folder="Meta Ads"
      />
    </div>
  )
}
