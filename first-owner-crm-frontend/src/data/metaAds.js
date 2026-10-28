/* ============================================================
   Meta Ads Center — Facebook + Instagram ad management data
   Connected Account: First Owner (Mahadev Group)
   ============================================================ */

/* ----- Connected ad account ----- */
export const AD_ACCOUNT = {
  name: 'First Owner',
  id: 'act_1398872329009090',
  currency: 'INR',
  balance: 0,           // wallet balance (usable)
  creditLine: 0,
  spentThisMonth: 0,
  spendCap: 50000,
  status: 'Active',
  timezone: 'Asia/Kolkata (GMT+5:30)',
  businessId: 'Harsh Bhavsar - harshbhavshar44.mahadevgrp@gmail.com',
}

/* ----- Connected Facebook Pages + Instagram accounts ----- */
export const CONNECTED = [
  { id: 'page_fo_tech', type: 'facebook', name: 'First Owner (Mahadev Group)', handle: 'firstownertech', followers: 0, reach: 0, verified: true, linked: true },
  { id: 'page_fo_media', type: 'instagram', name: 'First Owner (Mahadev Group) IG', handle: 'firstowner.ai', url: 'https://instagram.com/firstowner.ai', followers: 0, reach: 0, verified: true, linked: true },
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
  { id: 'leads',      label: 'Lead Generation', desc: 'Collect leads through instant forms', icon: 'UserPlus',      color: 'indigo',  result: 'Leads' },
  { id: 'messages',   label: 'Messages',        desc: 'Start conversations on WhatsApp / Messenger', icon: 'MessageCircle', color: 'emerald', result: 'Chats' },
  { id: 'traffic',    label: 'Traffic',         desc: 'Drive visits to your website / landing page',      icon: 'MousePointerClick', color: 'sky', result: 'Clicks' },
  { id: 'awareness',  label: 'Awareness',       desc: 'Reach as many people as possible',     icon: 'Megaphone',     color: 'violet',  result: 'Reach' },
  { id: 'engagement', label: 'Engagement',      desc: 'Grow likes, comments and shares on posts',   icon: 'Heart',        color: 'rose',    result: 'Engagements' },
  { id: 'sales',      label: 'Sales / Orders', desc: 'Drive direct service order conversions',      icon: 'ShoppingBag',  color: 'amber',   result: 'Purchases' },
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
export const PAYMENT_METHODS = []

/* Quick top-up presets */
export const TOPUP_PRESETS = [2000, 5000, 10000, 25000, 50000]
