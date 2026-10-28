/* ============================================================
   Master Data — central dropdown / master lists used across
   the CRM (lead forms, projects, payments, staff, etc.)
   ============================================================ */

export const MASTER_LISTS = [
  {
    id: 'sources', title: 'Lead Sources', icon: 'Radio', grad: 'from-indigo-500 to-violet-500',
    note: 'Source dropdown in the Leads & Follow-ups form',
    items: ['Meta Ads', 'Google Ads', 'Instagram', 'LinkedIn', 'WhatsApp Business', 'Google Search / SEO', 'Referral', 'Website Inquiry', 'Upwork / Fiverr', 'Repeat Client'],
  },
  {
    id: 'deliveryModes', title: 'Delivery Modes', icon: 'MonitorSmartphone', grad: 'from-emerald-500 to-teal-500',
    note: 'Project delivery / engagement mode dropdown',
    items: ['Remote', 'On-site', 'Hybrid', 'Monthly Retainer', 'One-time Project', 'Dedicated Resource'],
  },
  {
    id: 'modes', title: 'Payment Modes', icon: 'CreditCard', grad: 'from-sky-500 to-blue-500',
    note: 'Receive & Payment Master mode dropdown',
    items: ['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Card', 'Net Banking'],
  },
  {
    id: 'serviceCats', title: 'Service Categories', icon: 'Tag', grad: 'from-amber-500 to-orange-500',
    note: 'Service / package classification',
    items: ['Video Editing', 'Website Development', 'CRM / SaaS Development', 'Web & Mobile Apps', 'Social Media Marketing', 'Paid Ads (Meta / Google)', 'SEO & GMB', 'Branding & Design', 'AI Automation'],
  },
  {
    id: 'designations', title: 'Staff Designations', icon: 'Briefcase', grad: 'from-violet-500 to-fuchsia-500',
    note: 'Staff Management role dropdown',
    items: ['Project Manager', 'Full Stack Developer', 'Frontend Developer', 'Backend Developer', 'UI / UX Designer', 'Video Editor', 'Graphic Designer', 'SEO Executive', 'Performance Marketer', 'Content Writer', 'Business Development Executive', 'Accountant'],
  },
  {
    id: 'cancelReasons', title: 'Cancellation Reasons', icon: 'Ban', grad: 'from-rose-500 to-pink-500',
    note: 'Project / order cancellation reason dropdown',
    items: ['Budget not approved', 'Scope change', 'Client went with another agency', 'Payment issue', 'Requirement on hold', 'Duplicate order'],
  },
  {
    id: 'techStack', title: 'Tech Stack', icon: 'Code2', grad: 'from-cyan-500 to-sky-500',
    note: 'Project tech stack tagging',
    items: ['React / Next.js', 'Node.js', 'Python', 'Laravel / PHP', 'React Native / Flutter', 'WordPress / Shopify', 'PostgreSQL / MongoDB', 'AWS / Vercel'],
  },
  {
    id: 'idProofs', title: 'KYC Document Types', icon: 'IdCard', grad: 'from-teal-500 to-emerald-500',
    note: 'Client onboarding document dropdown',
    items: ['GST Certificate', 'PAN Card', 'Aadhaar Card', 'Company Registration', 'Signed Agreement / SOW', 'Purchase Order'],
  },
]
