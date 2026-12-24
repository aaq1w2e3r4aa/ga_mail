export async function audit(env,event,data={}){
 const entry={at:new Date().toISOString(),event,...data};
 console.log(JSON.stringify(entry));
 try{
 const db=env.MAIL_STATE.withSession("first-primary");
 await db.prepare("CREATE TABLE IF NOT EXISTS feature_logs(id INTEGER PRIMARY KEY AUTOINCREMENT,at TEXT,event TEXT,detail TEXT)").run();
 await db.prepare("INSERT INTO feature_logs(at,event,detail) VALUES(?,?,?)").bind(entry.at,event,JSON.stringify(data)).run();
 await db.prepare("DELETE FROM feature_logs WHERE at < ?").bind(new Date(Date.now()-90*86400000).toISOString()).run();
 }catch{console.warn("feature_log_write_failed")}
}
export const errorCode=e=>String(e?.code||e?.message||"UNKNOWN").match(/^[A-Z][A-Z0-9_]{1,80}$/)?.[0]||"REQUEST_FAILED";
