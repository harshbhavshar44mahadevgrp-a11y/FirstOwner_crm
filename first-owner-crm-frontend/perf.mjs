import fs from 'fs'
import { computeEmployee, monthRange } from './compute.mjs'
const COLS=['bookings','leads','customers','staff','volunteers','trips','receipts','approvals','staff_reports','attendance','incentives','staff_leaves','staff_advances','allotments','join_trips']
const MAP={staff_reports:'crm_staff_reports',join_trips:'crm_join_trips'}
const data={}; for(const c of COLS){const f=`/var/www/firstowner/data/${MAP[c]||'crm_'+c}.json`;data[c]=fs.existsSync(f)?JSON.parse(fs.readFileSync(f,'utf8')):[]}
for(const day of ['2026-07-22','2026-07-21']){
  const e=computeEmployee(data,['borana dipika'],monthRange(new Date(day+'T06:00:00')),day)
  const p=e.performance
  console.log(`AAJ ${day}: perf.submitted=${p.submitted}, calls=${p.totals.calls}, leads=${p.totals.leads} → ${p.submitted?'panel me aaj ki report':'EMPTY STATE (aaj report nahi)'}`)
}
