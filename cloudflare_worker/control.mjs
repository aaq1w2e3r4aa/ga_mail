import {audit} from "./audit.mjs";
async function database(env) {
  const db = env.MAIL_STATE.withSession("first-primary")
  await db.prepare("CREATE TABLE IF NOT EXISTS program_control (id INTEGER PRIMARY KEY, enabled INTEGER NOT NULL, changed INTEGER NOT NULL)").run()
  return db
}
export async function readControl(env) {
  const db = await database(env)
  return await db.prepare("SELECT enabled, changed FROM program_control WHERE id=1").first() || {enabled:0,changed:0}
}
async function sessionKey(token) {
  const digest = await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token))
  return btoa(String.fromCharCode(...new Uint8Array(digest)))
}

async function sessions(env) {
  const db = env.MAIL_STATE.withSession("first-primary")
  await db.prepare("CREATE TABLE IF NOT EXISTS control_sessions (key TEXT PRIMARY KEY, expires INTEGER NOT NULL)").run()
  return db
}

// Grant control only after the configured account succeeds at the real login endpoint.
export async function registerLogin(env, credentials, result) {
  const token = result?.data?.usertoken || result?.data?.user?.usertoken || result?.usertoken
  if (!env.MAIL_USERNAME || !env.MAIL_PASSWORD || credentials?.username!==env.MAIL_USERNAME ||
      credentials.password!==env.MAIL_PASSWORD || typeof token!=="string" || !token ||
      result.success===false || result.ok===false) return
  const db = await sessions(env)
  await db.prepare("DELETE FROM control_sessions WHERE expires<=?").bind(Date.now()).run()
  await db.prepare("INSERT OR REPLACE INTO control_sessions VALUES (?,?)")
    .bind(await sessionKey(token),Date.now()+8*3600000).run()
}

export async function control(request,env) {
  const url=new URL(request.url)
  if (url.pathname!=="/__control") return null
  if (request.method!=="POST") return new Response(null,{status:405})
  const token=request.headers.get("Authorization")?.match(/^Bearer (\S+)$/)?.[1]
  if (!token || request.headers.get("Origin")!==url.origin) return new Response(null,{status:403})
  const key=await sessionKey(token)
  const db=await sessions(env)
  const action=await request.text()
  if (action==="logout") {
    await db.prepare("DELETE FROM control_sessions WHERE key=?").bind(key).run()
    return new Response(null,{status:204})
  }
  if (!["status","on","off","resume","cancel"].includes(action) && !action.startsWith("rule:")) return new Response(null,{status:400})
  if (!await db.prepare("SELECT 1 FROM control_sessions WHERE key=? AND expires>?").bind(key,Date.now()).first())
    return new Response(null,{status:403})
  if(action.startsWith("rule:")){
    let rule
    try { rule=JSON.parse(action.slice(5)) } catch { return new Response(null,{status:400}) }
    if(!validRule(rule)) return new Response(null,{status:400})
    const store=await database(env)
    await store.prepare("CREATE TABLE IF NOT EXISTS program_rules (id INTEGER PRIMARY KEY, config TEXT NOT NULL, updated INTEGER NOT NULL)").run()
    await store.prepare("INSERT INTO program_rules VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET config=excluded.config,updated=excluded.updated").bind(JSON.stringify(rule),Date.now()).run()
  }
  if(action==="on" || action==="off"){
    const db=await database(env)
    await db.prepare("INSERT INTO program_control VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET enabled=excluded.enabled,changed=max(program_control.changed+1,excluded.changed) WHERE program_control.enabled<>excluded.enabled").bind(Number(action==="on"),Date.now()).run()
  }
  const missing=["MAIL_USERNAME","MAIL_PASSWORD","WXPUSHER_APP_TOKEN","WXPUSHER_UID","MAIL_RETRY"].filter(x=>!env[x])
  const store=await database(env)
  await store.prepare("CREATE TABLE IF NOT EXISTS program_rules (id INTEGER PRIMARY KEY, config TEXT NOT NULL, updated INTEGER NOT NULL)").run()
  const saved=await store.prepare("SELECT config FROM program_rules WHERE id=1").first()
  const current=await readControl(env)
  const rule=saved?JSON.parse(saved.config):DEFAULT_RULE
  let schedule=await plan(store,rule,Date.now())
  if(action==="resume" && (!current.enabled || !schedule.slot || env.MAIL_NOTIFIER_ENABLED==="false")) return new Response(null,{status:409})
  if(action!=="status"){
    await store.prepare("UPDATE daily_calendar SET override=? WHERE day=?").bind(action==="resume"?schedule.slot:"",schedule.date).run()
    schedule=await plan(store,rule,Date.now())
  }
  if(action!=="status")await audit(env,"control_action",{action:action.startsWith("rule:")?"save_rule":action,rule:action.startsWith("rule:")?rule:undefined});
  const scheduleOpen=schedule.allowed
  const last=await store.prepare("SELECT scheduled_at,status FROM mail_run_logs ORDER BY rowid DESC LIMIT 1").first()
  return Response.json({...current,rule,scheduleOpen,schedule,last,missing,paused:env.MAIL_NOTIFIER_ENABLED==="false"},{headers:{"Cache-Control":"no-store"}})
}



export const DEFAULT_RULE={timezone:"Asia/Shanghai",workdays:[1,2,3,4,5],periods:[["08:00","12:00"],["14:30","17:30"]],closedDates:[],openDates:[]}
export function validRule(r){
 const time=x=>typeof x==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(x)
 const date=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&!Number.isNaN(Date.parse(x))&&new Date(x).toISOString().startsWith(x)
 return r&&r.timezone==="Asia/Shanghai"&&Array.isArray(r.workdays)&&r.workdays.length<=7&&r.workdays.every(x=>Number.isInteger(x)&&x>=0&&x<=6)&&
 Array.isArray(r.periods)&&r.periods.length<=3&&r.periods.every(p=>Array.isArray(p)&&p.length===2&&time(p[0])&&time(p[1])&&p[0]<p[1])&&
 Array.isArray(r.closedDates)&&Array.isArray(r.openDates)&&[...r.closedDates,...r.openDates].every(date)&&!r.openDates.some(d=>r.closedDates.includes(d))&&r.periods.every(([a,b],i)=>!r.periods.slice(i+1).some(([c,d])=>a<d&&c<b))
}

export async function plan(db,rule,now,refresh=false){
  const local=new Date(now+8*3600000).toISOString()
  const date=local.slice(0,10), time=local.slice(11,16)
  await db.prepare("CREATE TABLE IF NOT EXISTS daily_calendar(day TEXT PRIMARY KEY, work INTEGER, note TEXT, updated INTEGER, override TEXT DEFAULT '')").run()
  let row=await db.prepare("SELECT * FROM daily_calendar WHERE day=?").bind(date).first()
  if(refresh || !row || (row.work===null && now-row.updated>=300000)){
    const controller=new AbortController()
    let success=false
    const timer=setTimeout(()=>controller.abort(),4500)
    try {
      const res=await fetch("https://holiday.dreace.top/?date="+date,{signal:controller.signal})
      const info=await res.json()
      if(!res.ok || info.date!==date || typeof info.isHoliday!=="boolean")throw Error("calendar")
      await db.prepare("INSERT INTO daily_calendar(day,work,note,updated) VALUES(?,?,?,?) ON CONFLICT(day) DO UPDATE SET work=excluded.work,note=excluded.note,updated=excluded.updated")
        .bind(date,Number(!info.isHoliday),String(info.note||"").slice(0,24),now).run()
      success=true
    } catch {
      await db.prepare("INSERT OR IGNORE INTO daily_calendar(day,updated) VALUES(?,?)").bind(date,now).run()
      await db.prepare("UPDATE daily_calendar SET updated=? WHERE day=? AND work IS NULL").bind(now,date).run()
    } finally {clearTimeout(timer)}
    await audit({MAIL_STATE:{withSession:()=>db}},"calendar_refresh",{date,success});
    row=await db.prepare("SELECT * FROM daily_calendar WHERE day=?").bind(date).first()
  }
  const manual=rule.openDates.includes(date)?1:rule.closedDates.includes(date)?0:null
  const work=manual??row.work
  const period=rule.periods.find(([a,b])=>time>=a&&time<b)
  const slot=work && period ? period.join("-"):""
  const resumed=Boolean(slot && row.override===slot)
  const allowed=!period || work===0 || resumed
  const note=manual!==null?(manual?"指定工作日":"指定休息日"):row.note||(work===null?"日历暂不可用":work?"工作日":"休息日")
  return {date,time,note,slot,resumed,allowed,end:period?.[1],unknown:work===null}
}
