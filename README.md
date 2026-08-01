# First Owner CRM — EK SERVER (Frontend + Backend, sab port 4000 pe)

Ab frontend aur backend **sach me ek hi server** pe chalte hain — port **4000**.
Ek hi process, ek hi URL. (Pehle do port the — ab ek.)

## Kaise chalayein (Windows)

### Pehli baar (ek baar)
```powershell
cd "D:\website\First Owner CRM"
npm install
npm run setup
```

### Chalane ke liye — 2 command
```powershell
cd "D:\website\First Owner CRM"
npm run build     # frontend ko backend ke andar build karta hai
npm start         # ek server on port 4000
```
→ Browser me kholo: **http://localhost:4000** — poora CRM yahin.

Band karne ke liye: `Ctrl+C`.

> **Note:** Code me kuch badlo to `npm run build` dobara chalao, phir `npm start`.

### Login (local)
| Username     | Password    | Role        |
|--------------|-------------|-------------|
| `superadmin` | `admin@123` | Super Admin |
| `admin`      | `admin@123` | Admin       |
| `dipika`     | `emp@123`   | Employee    |

## Ye ab kaise EK server hai

```
        http://localhost:4000   ← sab kuch yahin
   ┌───────────────────────────────────────────┐
   │  Next.js server (port 4000)                │
   │   /            → poora CRM (React app)      │
   │   /crm-static/ → CRM ke JS/CSS files        │
   │   /api/*       → saara data + auth API      │
   │   /trips       → public trip page           │
   │   /feedback    → public feedback form        │
   └───────────────────────────────────────────┘
```

- Frontend `npm run build` se `first-owner-crm-backend/public/crm-static/` me build hota hai.
- Backend (Next.js) usi ko `/` pe serve karta hai + saare API. **Ek process, ek port.**
- API same-origin hai (4000), isliye CORS/proxy ka koi jhanjhat nahi.
- Data `first-owner-crm-backend/data/` me JSON files me. Backup `backups/` me (roz auto).

## Development mode (optional — sirf coding ke waqt)

Fast hot-reload chahiye (code likhte waqt turant change dikhe) to:
```powershell
npm run dev
```
Ye do process chalata hai — backend 4000 + frontend 5173 (proxy se jude). Ye sirf
development ke liye; asli "ek server" upar wala `npm run build` + `npm start` hai.

## Folder structure

- `package.json` — root scripts (build / start / dev)
- `first-owner-crm-frontend/` — CRM ka UI (React + Vite), build hoke backend me jata hai
- `first-owner-crm-backend/` — Next.js server: CRM serve + API + public pages
  - `src/app/route.ts` — `/` pe CRM serve karta hai
  - `src/app/api/*` — saare API endpoints
  - `src/app/trips`, `src/app/feedback` — public pages
  - `src/lib/` — data layer, notifications, backup, auth

## Office Network Login Restriction (Employee)

**Employee sirf office ke network (office Wi-Fi / broadband) se hi login kar sakta hai.**
Browser Wi-Fi ka SSID nahi bata sakta, isliye office ka **public static IP** verify hota
hai — jo office ke internet se jude har device pe same hota hai.

- **Kispe:** sirf `employee`. **Admin aur Super Admin kabhi block nahi hote** — ye
  server-side hard rule hai, UI se bhi nahi badal sakta.
- **Kahan set karo:** Super Admin → **User Management** page → sabse neeche
  "Office Network Login Restriction" panel. Office ke Wi-Fi se live site khol kar
  **"Add my current IP"** dabao, bas.
- **Galat network se login:** _"Login is only allowed when connected to the company's
  office network."_
- **Safety:** jab tak ek bhi office IP add nahi hota, restriction **band** rehti hai aur
  login pehle jaisa hi chalta hai — koi accidentally lock out nahi hota.
- **Live jaane ke baad:** panel me "Local network (LAN) ko bhi office maano" wala
  checkbox **hata dena** — tab restriction 100% sakht ho jaati hai.

Code (naya feature, purana kuch nahi badla):

| File | Kya |
|---|---|
| `first-owner-crm-backend/src/lib/officeNetwork.ts` | poora logic — IP detect, match, config |
| `first-owner-crm-backend/src/app/api/crm/office-network/route.ts` | config + live check API |
| `first-owner-crm-backend/src/app/api/crm/auth/route.ts` | `op:"login"` me check (password ke baad) |
| `first-owner-crm-frontend/src/components/network/OfficeNetworkPanel.jsx` | Super Admin ka config panel |
| `first-owner-crm-frontend/src/lib/officeNetworkApi.js` | client |
| `first-owner-crm-frontend/src/context/Auth.jsx` | saved session bhi verify hota hai |
| `data/crm_allowed_office_ips.json`, `data/crm_office_network.json` | whitelist + settings |

Optional env (`first-owner-crm-backend/.env`): `OFFICE_ALLOWED_IPS`, `OFFICE_NET_TRUST_PROXY`.

## Daily Work Update (12:40 PM / 6:40 PM) — Employee

Employee ko din me **2 baar** apna kaam ka update dena hota hai:

| Slot | Deadline |
|---|---|
| Afternoon Update | **12:40 PM** |
| Evening Update | **6:40 PM** |

- **Kahan:** Staff & Developers → **Daily Update** tab.
- **Employee ko:** do card dikhte hain (Pending / On Time / Late / Overdue), kaam likh kar
  submit karta hai. Baad me badal bhi sakta hai — par late/on-time nahi badalta.
- **Admin ko:** poori team ke updates, date filter, aur **Approve / Rework** (note ke saath).
  Admin ka note employee ke card pe dikhta hai. Upar chip me dikhta hai **"aaj kisne update
  nahi diya"**.
- **Late kaise decide hota hai:** submit ka time **server** ke `createdAt` se liya jaata hai,
  browser ke bheje time se nahi — isliye laptop ka clock badal kar "on time" nahi dikha sakte.

## Attendance late rule — 10:10 AM ke baad Half Day

- **10:10 AM ke baad** attendance di to us din ki attendance apne aap **Half Day** ho jaati hai.
- Employee ke form me **Check-In field nahi dikhti** — us waqt ka time system khud stamp karta
  hai (9:30 likh kar bachne ka rasta band). Admin manually koi bhi time daal sakta hai.
- Absent / Leave par ye rule nahi lagta.
- Table me late check-in par laal **LATE** badge, aur ek naya stat card **"Half Day (Late)"**.

**Time badalna ho** (12:40 / 6:40 / 10:10) → sirf ek file:
`first-owner-crm-frontend/src/lib/employeeRules.js`

Code (naye files, purana kuch nahi hataya):

| File | Kya |
|---|---|
| `first-owner-crm-frontend/src/lib/employeeRules.js` | dono rule ka time + logic |
| `first-owner-crm-frontend/src/components/staff/DailyUpdateView.jsx` | Daily Update tab |
| `first-owner-crm-frontend/src/components/staff/AttendanceView.jsx` | half-day rule |
| `first-owner-crm-backend/src/lib/crmStore.ts` | `daily_updates` collection |
| `data/crm_daily_updates.json` | updates ka data |

## Volunteer poori tarah hata diya gaya hai

CRM me ab **sirf 3 role** hain — Super Admin / Admin / Employee. Volunteer se juda
har module, page, field, dashboard, approval tab, search source aur collection nikal
diya gaya hai:

| Kya hataya | Kahan se |
|---|---|
| Volunteer role | `src/data/roles.js` (ROLES + ROLE_ORDER + SUB_TABS) |
| Volunteer Dashboard | `src/pages/dashboards/VolunteerDashboard.jsx` **(file delete)** |
| Volunteer Master tab | `src/components/staff/VolunteerView.jsx` **(file delete)** + `STAFF_TABS` |
| Volunteer Approval tab | `src/data/approvals.js` → `APPROVAL_TABS` |
| "Volunteers" KPI + approval row | `src/lib/useDashboardData.js` |
| `computeVolunteer()` dashboard data | `src/lib/useMyDashboardData.js` |
| Global search ka Volunteer source | `src/lib/globalSearch.js`, `src/components/Topbar.jsx` |
| `crm_volunteers` collection | `crmStore.ts`, `db.ts` + `data/crm_volunteers.json` delete |
| Starter volunteer account (meera) | `api/crm/auth/route.ts` → `DEFAULT_USERS` |

**Rename hue (feature bacha, sirf volunteer shabd gaya):**

- Vehicle Allotment → "Volunteer Name" field ab **"Assigned Staff"** (`assignedTo`),
  list live staff se aati hai.
- Join Trip → "Applied By" dropdown ab live **staff** list se.
- Trip Report → "Send to Volunteer" button ab **"Send to Staff"**.

> Removal se pehle ka code backup: `_backup-before-volunteer-removal.zip` (project root).
> Sab theek chal raha hai to ye zip delete kar sakte ho.

## Dropdowns — shared `<Select>`

Browser ka native `<select>` apna OS wala safed box aur neela highlight dikhata hai, aur
uski list CSS se style **nahi** ho sakti. Isliye poore CRM me ek hi custom dropdown use
hota hai: `first-owner-crm-frontend/src/components/ui/Select.jsx`

Naya dropdown banate waqt native jaisa hi likho — bas `s` capital:

```jsx
<Select value={v} onChange={(e) => set(e.target.value)}>
  <option value="">All Services</option>
  {list.map((s) => <option key={s} value={s}>{s}</option>)}
</Select>
```

- `onChange` ko wahi `{ target: { value } }` milta hai → purane handler waise hi chalte hain.
- `options={['a','b']}` ya `options={[{ value, label, desc, icon, badge }]}` bhi de sakte ho.
- List **portal** me khulti hai, isliye table / modal / `overflow-hidden` card ke andar
  kabhi cut nahi hoti. Jagah kam ho to apne aap upar khulti hai.
- Keyboard: `↑ ↓ Home End` move, `Enter`/`Space` select, `Esc` band.
- Dark modal ke andar `tone="dark"` do (FormModal already deta hai).

> `FormModal` (`type: 'select'` wale saare add/edit form) aur `sms/fields.jsx` ka
> `SelectInput` isi ko use karte hain — ek jagah badla, sab jagah badal jaata hai.

## Booking module poori tarah hata diya gaya hai

CRM me ab **koi booking module nahi** hai. Jo hata:

| Kya | Kahan se |
|---|---|
| **Project & Order Master** (6 tabs: Client Requirement, Advance Verify, Project Approval, Project Master, Milestone Collection, Cancelled Projects) | `pages/BookingMaster.jsx` + `components/bookings/*` **(7 files delete)** |
| **My Projects & Orders** | `pages/MyBooking.jsx` + `components/mybooking/*` **(5 files delete)** |
| Trip-wise Booking Summary (teeno dashboard se) | `components/TripwiseBookingSummary.jsx` **(delete)** |
| Trip Report Format tab (poora booking report tha) | `components/trips/TripReportFormat.jsx` **(delete)** |
| Marketing ROI panel (revenue booking se aata tha) | `components/analytics/SourceRoiPanel.jsx` **(delete)** |
| KPI: Month Business, Month Bookings, Collection Pending, Month Income | `lib/useDashboardData.js` |
| KPI: My Bookings, My Business, My Total Bookings, My Collection Pending | `lib/useMyDashboardData.js` |
| Pending work: Booking Confirmations, Payment Collection, Trip Assignments | `lib/useDashboardData.js` |
| Booking Approval row (pending approvals) | `lib/useDashboardData.js` |
| Customer timeline ka booking/cancel event | `components/customer/CustomerTimeline.jsx` |
| Referral panel ka booking count + revenue | `components/customer/ReferralCreditSection.jsx` |
| Global search ka "Booking" source | `lib/globalSearch.js`, `components/Topbar.jsx` |
| `bookings` CRM collection + `bridgeBooking()` | `crmStore.ts`, `crmBridge.ts` |
| Booking notifications + owner digest ka booking hissa | `lib/notify.ts` |

**Command Center ka chart badal gaya:** pehle *Business vs Collection* tha (business booking
value se aata tha) — ab **Collection vs Expense** (paisa aaya vs paisa gaya).

**Services list:** `data/bookings.js` ka `BOOKING_TRIPS` ab
`data/services.js` → `SERVICE_OPTIONS` hai (Invoice aur Client Invoices me chahiye tha).

> ⚠️ **`crm_bookings.json` file jaan-bujh ke rakhi hai** — website ka
> `/api/trip-registration`, packages stats aur `notify.ts` usme likhte/padhte hain.
> `db.ts` ke ALLOWED se hataya to **public site ki registration API fail ho jayegi**.
> CRM ki API (`/api/crm/bookings`) se ye collection hata di gayi hai.

> Removal se pehle ka backup: `_backup-before-booking-removal.zip` (project root).

## Notes

- Node.js 20+ chahiye (`node -v`).
- Backend port **4000** — 3000 pe aapke doosre projects ke saath takraav na ho.
- Ye copy hai — isme kuch bhi karo, live website/CRM pe koi asar nahi.
