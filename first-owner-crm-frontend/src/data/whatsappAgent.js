/* ----- WhatsApp Automation Agent -----
   Fully-automatic assistant that talks to clients from lead → project kickoff. */

/* Journey automation: each stage auto-fires a WhatsApp message on its trigger. */
export const JOURNEY = [
  {
    id: 'welcome', stage: 'New Lead', trigger: 'As soon as a new lead arrives', icon: 'Sparkles', color: 'sky', auto: true,
    template: 'Hello (name)! 🙏 Welcome to First Owner Media. Would you like to know more about (service)? I will be happy to help. 😊',
  },
  {
    id: 'followup', stage: 'Follow-up', trigger: 'No reply within 24 hours', icon: 'Clock', color: 'amber', auto: true,
    template: 'Hi (name), are you still interested in (service)? I can schedule a free demo / audit call for you. 💻',
  },
  {
    id: 'quotation', stage: 'Quotation Sent', trigger: 'When the quotation is ready', icon: 'FileText', color: 'violet', auto: true,
    template: 'Dear (name), your (service) proposal is ready — ₹(amount). Full scope and timeline: (link). Reply to proceed ✅',
  },
  {
    id: 'negotiation', stage: 'Negotiation', trigger: 'Client asks about price / discount', icon: 'Handshake', color: 'orange', auto: false,
    template: 'Hi (name), special pricing is available on an annual retainer! Share your monthly budget and scope and I will suggest the best plan 💰',
  },
  {
    id: 'payment', stage: 'Payment / Order', trigger: 'Client confirms the order', icon: 'CreditCard', color: 'emerald', auto: true,
    template: 'Great (name)! 🎉 Please pay ₹(advance) advance to confirm the project: (payment_link). Kickoff starts as soon as payment is received 🚀',
  },
  {
    id: 'confirmed', stage: 'Project Confirmed', trigger: 'When payment is received', icon: 'CheckCircle2', color: 'green', auto: true,
    template: 'Congratulations (name)! ✅ Your (service) project is confirmed ((date)). Order No: (reg_no). Your project manager will contact you shortly. 🚀',
  },
  {
    id: 'postdelivery', stage: 'Post-Delivery', trigger: 'After the project is delivered', icon: 'Star', color: 'fuchsia', auto: true,
    template: '(name), how was the (service) delivery? 🌟 Share your feedback / Google review and get a 10% loyalty discount on your next project! 📈',
  },
]

export const JOURNEY_PLACEHOLDERS = ['(name)', '(service)', '(amount)', '(link)', '(advance)', '(payment_link)', '(date)', '(reg_no)']

/* Keyword auto-replies */
export const KEYWORD_RULES = [
  { id: 1, keyword: 'price', reply: 'Pricing depends on scope and duration. Which service do you need (website / video / ads / CRM)? I will send you an exact quote 💵', active: true },
  { id: 2, keyword: 'portfolio', reply: 'Sure! Here is our latest work and case studies: (link). Which industry example would you like to see? 🎬', active: true },
  { id: 3, keyword: 'timeline', reply: 'Website takes 3–4 weeks, CRM 6–8 weeks, and a monthly retainer starts the same week. What is your deadline? 📅', active: true },
  { id: 4, keyword: 'cancel', reply: 'Cancellation policy: 100% refund before kickoff; after work starts, completed milestones are non-refundable. Contact us for details 🙏', active: true },
  { id: 5, keyword: 'payment', reply: 'Payment can be made via UPI / bank transfer / card. The project kicks off with a 30% advance 💳', active: false },
]

/* Live conversations the agent is handling */
// CRM live hai — demo chats hata di. Asli conversations WhatsApp API se aayengi.
export const CONVERSATIONS = []

/* Canned bot reply used when the agent's bot auto-responds in a live chat */
export const BOT_REPLIES = [
  'Absolutely! I will arrange this for you. Anything else you need? 😊',
  'Great! Your slot is on hold. Please pay the advance to confirm the project and I will take it forward ✅',
  'Yes, this is included in the scope. Any other questions? 💻',
  'Perfect! I am sending the proposal. I will lock the kickoff date once the scope is confirmed 🚀',
]

export const AGENT = {
  name: 'First Owner AutoBot',
  number: '+91 90000 12345',
  hours: '9:00 AM – 9:00 PM',
}
