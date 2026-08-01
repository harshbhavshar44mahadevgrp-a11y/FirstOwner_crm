/* ============================================================
   Meta Ads Center — Facebook + Instagram ad management data
   Sab kuch yahi CRM se: create ad · run/pause · edit · add funds
   ============================================================ */

/* ----- Connected ad account ----- */
export const AD_ACCOUNT = {
  name: 'First Owner',
  id: 'act_1028943771',
  currency: 'INR',
  balance: 18450,           // wallet balance (usable)
  creditLine: 25000,
  spentThisMonth: 84230,
  spendCap: 150000,
  status: 'Active',
  timezone: 'Asia/Kolkata (GMT+5:30)',
  businessId: 'First Owner Business Manager',
}

/* ----- Connected Facebook Pages + Instagram accounts ----- */
/* ----- Connected Facebook Pages + Instagram accounts ----- */
export const CONNECTED = [
  { id: 'page_fo_tech', type: 'facebook', name: 'First Owner Tech', handle: 'firstownertech', followers: 18400, reach: 45200, verified: true, linked: true },
  { id: 'page_fo_media', type: 'instagram', name: 'First Owner Media (IG)', handle: 'firstowner.media', followers: 12500, reach: 38900, verified: true, linked: true },
]

/* ----- Top KPI cards (account performance, this month) ----- */
export const AD_STATS = {
  spend: 0,
  reach: 0,
  impressions: 0,
  clicks: 0,
  ctr: 0,            // %
  cpc: 0,            // ₹
  leads: 0,
  cpl: 0,            // cost per lead ₹
  roas: 0,           // return on ad spend (x)
  conversions: 0,
}

/* ----- Spend + leads trend (last 14 days) ----- */
export const SPEND_SERIES = []

/* ----- Objective options for creating an ad ----- */
export const OBJECTIVES = [
  { id: 'leads',      label: 'Lead Generation', desc: 'Instant form bharwa ke leads collect karo', icon: 'UserPlus',      color: 'indigo',  result: 'Leads' },
  { id: 'messages',   label: 'Messages',        desc: 'WhatsApp / Messenger par baat shuru karwao', icon: 'MessageCircle', color: 'emerald', result: 'Chats' },
  { id: 'traffic',    label: 'Traffic',         desc: 'Website / landing page par visits laao',      icon: 'MousePointerClick', color: 'sky', result: 'Clicks' },
  { id: 'awareness',  label: 'Awareness',       desc: 'Zyada se zyada logon tak service pahunchao',     icon: 'Megaphone',     color: 'violet',  result: 'Reach' },
  { id: 'engagement', label: 'Engagement',      desc: 'Post par likes, comments aur shares badhao',   icon: 'Heart',        color: 'rose',    result: 'Engagements' },
  { id: 'sales',      label: 'Sales / Orders', desc: 'Direct service order conversions nikaalo',      icon: 'ShoppingBag',  color: 'amber',   result: 'Purchases' },
]

/* ----- Call-to-action buttons ----- */
export const CTAS = ['Get Quote', 'Book a Demo', 'Learn More', 'Sign Up', 'Send Message', 'Get Offer', 'Contact Us', 'Call Now']

/* ----- Placements ----- */
export const PLACEMENTS = [
  { id: 'feed',        label: 'Facebook Feed',     icon: 'Facebook',  on: true },
  { id: 'ig_feed',     label: 'Instagram Feed',    icon: 'Instagram', on: true },
  { id: 'stories',     label: 'Stories',           icon: 'CirclePlay', on: true },
  { id: 'reels',       label: 'Reels',             icon: 'Clapperboard', on: true },
  { id: 'marketplace', label: 'Marketplace',       icon: 'Store',     on: false },
  { id: 'messenger',   label: 'Messenger',         icon: 'MessageSquare', on: false },
]

/* ----- Live campaigns ----- */
export const CAMPAIGNS = []

/* ----- Saved / custom / lookalike audiences ----- */
export const AUDIENCES = []

/* ----- Recent page posts (boostable) ----- */
export const POSTS = []

/* ----- Wallet transactions ----- */
export const TRANSACTIONS = []

/* ----- Saved payment methods ----- */
export const PAYMENT_METHODS = [
  { id: 'pm1', type: 'card', brand: 'HDFC Visa',   last4: '4821', primary: true,  exp: '08/28' },
  { id: 'pm2', type: 'upi',  brand: 'Google Pay',  vpa: 'firstowner@okhdfcbank', primary: false },
  { id: 'pm3', type: 'card', brand: 'ICICI Master', last4: '7730', primary: false, exp: '11/27' },
]

/* Quick top-up presets */
export const TOPUP_PRESETS = [2000, 5000, 10000, 25000, 50000]
