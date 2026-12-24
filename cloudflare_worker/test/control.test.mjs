import {DatabaseSync} from "node:sqlite"
import assert from "node:assert/strict"
import {plan,DEFAULT_RULE,control,readControl,registerLogin} from "../control.mjs"
const db=new DatabaseSync(":memory:")
const env={MAIL_USERNAME:"owner",MAIL_PASSWORD:"sample",MAIL_STATE:{withSession:()=>({prepare(sql){const p=db.prepare(sql);return {run:()=>p.run(),first:()=>p.get(),bind:(...args)=>({run:()=>p.run(...args),first:()=>p.get(...args)})}}})}}
db.exec("CREATE TABLE mail_run_logs(scheduled_at TEXT,status TEXT)")
let requests=0
const realFetch=globalThis.fetch
globalThis.fetch=async url=>{
  requests++
  const date=url.split("=")[1]
  return Response.json({date,isHoliday:["2026-01-01","2026-12-26"].includes(date)})
}
const post=(body,key="valid")=>control(new Request("https://test.invalid/__control",{method:"POST",headers:{Origin:"https://test.invalid",Authorization:"Bearer "+key},body}),env)
assert.equal((await readControl(env)).enabled,0)
assert.equal((await post("on","invalid")).status,403)
import fs from "node:fs"
import vm from "node:vm"
const source=fs.readFileSync(new URL("../worker.js",import.meta.url),"utf8")
const ctx={audit:async()=>{},errorCode:e=>e.message,plan,DEFAULT_RULE,registerLogin,TextDecoder,control,readControl,URL,Response,Request,Headers,DurableObject:class{constructor(_ctx,env){this.env=env}}}
vm.runInNewContext(source.replace(/^import .*$/gm,"").split("\nexport {")[0],ctx)
const worker=ctx.worker_default
const hit=path=>worker.fetch(new Request("https://test.invalid/"+path),env)
env.ASSETS={fetch:async()=>new Response("original")}
assert.equal(await (await hit("")).text(),"original")
assert.equal((await hit("__control")).status,405)
ctx.tcpFetch=async()=>Response.json({data:{usertoken:"valid"}})
const login=username=>worker.fetch(new Request("https://test.invalid/api/am/sec/auth",{
  method:"POST",headers:{Origin:"https://test.invalid","X-Proxy-Manual-Redirect":"1"},
  body:JSON.stringify({username,password:"sample"})}),env)
await login("other")
assert.equal((await post("on")).status,403)
await login("owner")
assert.equal((await (await post("status")).json()).enabled,0)
let task
await worker.scheduled({scheduledTime:Date.now()},env,{waitUntil:p=>task=p})
await task
await new ctx.MailRetryCoordinator({},env).alarm()
const started=await (await post("on")).json()
assert.equal(started.enabled,1)
assert.equal((await (await post("on")).json()).changed,started.changed)
assert.equal((await (await post("off")).json()).enabled,0)
assert.equal(await (await hit("")).text(),"original")
assert.equal((await (await post("on")).json()).enabled,1)
assert.equal((await post("logout")).status,204)
assert.equal((await post("off")).status,403)
await login("owner")
db.exec("UPDATE control_sessions SET expires=0")
assert.equal((await post("off")).status,403)
const app=fs.readFileSync(new URL("../public/app.js",import.meta.url),"utf8")
const html=fs.readFileSync(new URL("../public/index.html",import.meta.url),"utf8")
import {Window} from "happy-dom"
const win=new Window({settings:{disableJavaScriptEvaluation:true,disableJavaScriptFileLoading:true,disableCSSFileLoading:true}})
const document=win.document
document.write(html)
const get=id=>document.getElementById(id)
const ui={state:{token:"valid"},document,setInterval:()=>{},
  fetch:(path,opts)=>worker.fetch(new Request("https://test.invalid"+path,{...opts,headers:{...opts.headers,Origin:"https://test.invalid"}}),env)}
vm.runInNewContext(app.slice(app.indexOf("function controlRequest("),app.indexOf("function updateSession(")),ui)
await login("owner")
await ui.showProgram()
assert.equal(get("rulePeriods").children.length,2)
await get("programToggle").onclick()
assert.equal((await readControl(env)).enabled,0)
await get("programToggle").onclick()
assert.equal((await readControl(env)).enabled,1)
get("addRulePeriod").click()
assert.equal(get("rulePeriods").children.length,3)
get("rulePeriods").lastChild.querySelector("button").click()
get("specialDay").value="2026-12-27"
get("setDay").click()
await get("saveRule").onclick()
assert.deepEqual((await (await post("status")).json()).rule.openDates,["2026-12-27"])
get("dateList").firstChild.click()
await get("saveRule").onclick()
assert.equal(get("dateList").children.length,0)
const store=env.MAIL_STATE.withSession()
const check=async(day,t,rule=DEFAULT_RULE,force=false)=>plan(store,rule,Date.parse(day+"T"+t+":00+08:00"),force)
db.exec("DELETE FROM daily_calendar")
requests=0
for(const [t,ok] of Object.entries({"00:00":true,"07:59":true,"08:00":false,"08:29":false,"08:30":false,"11:59":false,"12:00":true,"14:29":true,"14:30":false,"17:29":false,"17:30":true,"23:59":true}))
 assert.equal((await check("2026-12-24",t)).allowed,ok,t)
assert.equal(requests,1)
await check("2026-12-25","00:00",DEFAULT_RULE,true)
assert.equal(requests,2)
for(const [day,ok] of [["2026-01-01",true],["2026-01-04",false],["2026-12-26",true]])assert.equal((await check(day,"09:00")).allowed,ok)
assert.equal((await check("2026-01-04","09:00",{...DEFAULT_RULE,closedDates:["2026-01-04"]})).allowed,true)
const original=Date.now
Date.now=()=>Date.parse("2026-12-24T09:00:00+08:00")
db.exec("UPDATE control_sessions SET expires=9999999999999")
await ui.showProgram()
assert.equal(get("resumeNow").hidden,false)
await get("resumeNow").onclick()
assert.equal((await check("2026-12-24","09:01")).resumed,true)
assert.equal((await check("2026-12-24","15:01")).allowed,false)
await get("resumeNow").onclick()
assert.equal((await check("2026-12-24","09:02")).allowed,false)
let runs=0
ctx.runMailNotification=async()=>{runs++}
ctx.Date=Date
const tick=async iso=>{
  Date.now=()=>Date.parse(iso)
  await worker.scheduled({scheduledTime:Date.now()},env,{waitUntil:p=>task=p})
  await task
}
db.exec("UPDATE program_control SET enabled=0")
db.exec("DELETE FROM daily_calendar")
const normalFetch=globalThis.fetch
globalThis.fetch=async()=>{throw Error("offline")}
await tick("2026-12-25T16:00:00Z")
const readHoliday=()=>db.prepare("SELECT work FROM daily_calendar WHERE day='2026-12-26'").get().work
assert.equal(readHoliday(),null)
globalThis.fetch=normalFetch
await tick("2026-12-25T16:10:00Z")
assert.equal(readHoliday(),0)
await tick("2026-12-26T16:10:00Z")
assert.equal(db.prepare("SELECT work FROM daily_calendar WHERE day='2026-12-27'").get().work,1)
assert.equal(runs,0)
const before=requests
await tick("2026-12-27T16:00:00Z")
assert.equal(requests,before+1)
assert.equal(db.prepare("SELECT work FROM daily_calendar WHERE day='2026-12-28'").get().work,1)
assert.equal(runs,0)
db.exec("UPDATE program_control SET enabled=1")
await tick("2026-12-28T00:00:00Z")
await new ctx.MailRetryCoordinator({},env).alarm()
assert.equal(runs,0)
await tick("2026-12-28T04:00:00Z")
assert.equal(runs,1)
assert.equal(requests,before+1)
Date.now=original
globalThis.fetch=async()=>{throw Error()}
assert.equal((await check("2027-02-01","09:00")).allowed,false)
assert.equal((await check("2027-02-01","18:00")).allowed,true)
globalThis.fetch=realFetch
ui.state.token=""
await ui.showProgram()
assert.ok(get("programPanel").classList.contains("hidden"))
await win.happyDOM.close()
