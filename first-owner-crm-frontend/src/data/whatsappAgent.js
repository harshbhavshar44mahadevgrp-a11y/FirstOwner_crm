/* ----- WhatsApp Automation Agent -----
   Fully-automatic assistant that talks to clients from lead → project kickoff. */

/* Journey automation: each stage auto-fires a WhatsApp message on its trigger. */
export const JOURNEY = [
  {
    id: 'welcome', stage: 'New Lead', trigger: 'Jaise hi nayi lead aaye', icon: 'Sparkles', color: 'sky', auto: true,
    template: 'Namaste (name)! 🙏 First Owner Media me aapka swagat hai. Aap (service) ke baare me jaanna chahte hain? Main aapki poori help karunga. 😊',
  },
  {
    id: 'followup', stage: 'Follow-up', trigger: '24 ghante tak reply na aaye', icon: 'Clock', color: 'amber', auto: true,
    template: 'Hi (name), (service) ke liye abhi bhi interested hain? Main aapke liye ek free demo / audit call schedule kar sakta hoon. 💻',
  },
  {
    id: 'quotation', stage: 'Quotation Sent', trigger: 'Quotation ready hone par', icon: 'FileText', color: 'violet', auto: true,
    template: 'Dear (name), aapka (service) proposal ready hai — ₹(amount). Full scope aur timeline: (link). Aage badhne ke liye reply karein ✅',
  },
  {
    id: 'negotiation', stage: 'Negotiation', trigger: 'Client price / discount pooche', icon: 'Handshake', color: 'orange', auto: false,
    template: '(name) ji, annual retainer par special pricing available hai! Aapka monthly budget aur scope bata dijiye, main best plan nikaal deta hoon 💰',
  },
  {
    id: 'payment', stage: 'Payment / Order', trigger: 'Client order confirm kare', icon: 'CreditCard', color: 'emerald', auto: true,
    template: 'Great (name)! 🎉 Project confirm karne ke liye ₹(advance) advance pay karein: (payment_link). Payment hote hi kickoff shuru 🚀',
  },
  {
    id: 'confirmed', stage: 'Project Confirmed', trigger: 'Payment receive hone par', icon: 'CheckCircle2', color: 'green', auto: true,
    template: 'Congratulations (name)! ✅ Aapka (service) project confirm ho gaya ((date)). Order No: (reg_no). Project manager jaldi aapse connect karega. 🚀',
  },
  {
    id: 'postdelivery', stage: 'Post-Delivery', trigger: 'Project deliver hone ke baad', icon: 'Star', color: 'fuchsia', auto: true,
    template: '(name), (service) delivery kaisi rahi? 🌟 Apna feedback / Google review share karein aur next project par 10% loyalty discount payein! 📈',
  },
]

export const JOURNEY_PLACEHOLDERS = ['(name)', '(service)', '(amount)', '(link)', '(advance)', '(payment_link)', '(date)', '(reg_no)']

/* Keyword auto-replies */
export const KEYWORD_RULES = [
  { id: 1, keyword: 'price', reply: 'Pricing scope aur duration pe depend karti hai. Aapko kaunsi service chahiye (website / video / ads / CRM)? Main exact quote bhej deta hoon 💵', active: true },
  { id: 2, keyword: 'portfolio', reply: 'Zaroor! Ye raha hamara latest work aur case studies: (link). Kis industry ka example dekhna chahenge? 🎬', active: true },
  { id: 3, keyword: 'timeline', reply: 'Website 3–4 hafte, CRM 6–8 hafte aur monthly retainer same week start ho jaata hai. Aapki deadline kya hai? 📅', active: true },
  { id: 4, keyword: 'cancel', reply: 'Cancellation policy: kickoff se pehle 100% refund, work start hone ke baad completed milestone non-refundable. Details ke liye humse baat karein 🙏', active: true },
  { id: 5, keyword: 'payment', reply: 'Payment UPI / bank transfer / card se ho sakta hai. 30% advance par project kickoff ho jaata hai 💳', active: false },
]

/* Live conversations the agent is handling */
// CRM live hai — demo chats hata di. Asli conversations WhatsApp API se aayengi.
export const CONVERSATIONS = []

/* Canned bot reply used when the agent's bot auto-responds in a live chat */
export const BOT_REPLIES = [
  'Bilkul! Main aapke liye ye arrange kar deta hoon. Aur kuch chahiye? 😊',
  'Great! Slot hold kar liya hai. Project confirm karne ke liye advance pay karein aur main aage process kar deta hoon ✅',
  'Ji haan, ye scope me included hai. Koi aur sawaal? 💻',
  'Perfect! Main proposal bhej raha hoon. Scope confirm hote hi kickoff date lock kar dunga 🚀',
]

export const AGENT = {
  name: 'First Owner AutoBot',
  number: '+91 90000 12345',
  hours: '9:00 AM – 9:00 PM',
}
