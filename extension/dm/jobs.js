/* Background-only dm job registry. No credentials or raw server responses stored. */
'use strict';
const dmJobs=new Map();
const dmOrigin='https://www.dm.de';
function dmPath(items){return '/product/grid/'+items.map(x=>x.id).join(',');}
async function dmFinish(job,message){if(!job||!dmJobs.has(job.tabId))return;dmJobs.delete(job.tabId);clearTimeout(job.timer);const result={message,time:new Date().toISOString()};await browser.storage.local.set({lastResult:result}).catch(()=>{});job.resolve({ok:message.startsWith('Alle Mengen'),message});}
async function dmStart(msg,sender){
 const items=DodenaDmLogic.validate(msg.items);if(!/^[a-f0-9]{32}$/.test(msg.requestId)||seen.has(msg.requestId)||busy||dmJobs.size)throw Error('Auftrag ungültig oder bereits aktiv.');
 const source=sender.tab;if(!source)throw Error('HA-Auftrag erforderlich.');if(source?.cookieStoreId&&source.cookieStoreId!=='firefox-default'||source?.incognito)throw Error('Bitte normalen Firefox-Tab verwenden.');
 // Reserve synchronously before opening a tab.
 seen.add(msg.requestId);busy=true;let tab;
 try{tab=await browser.tabs.create({url:'about:blank',active:true,...(source?{windowId:source.windowId}:{})});if(tab.incognito||tab.cookieStoreId&&tab.cookieStoreId!=='firefox-default')throw Error('Bitte normales Firefox-Fenster verwenden.');
 const result=new Promise(resolve=>{const job={tabId:tab.id,items,requestId:msg.requestId,phase:'ready',resolve};dmJobs.set(tab.id,job);job.timer=setTimeout(()=>dmFinish(job,'Zeitlimit: Warenkorb prüfen, nicht erneut auslösen.'),240000);});
 if(source)await browser.tabs.sendMessage(source.id,{type:'accepted',requestId:msg.requestId},{frameId:0}).catch(()=>{});
 try{await browser.tabs.update(tab.id,{url:dmOrigin+dmPath(items)});}catch{await dmFinish(dmJobs.get(tab.id),'dm-Seite konnte nicht geöffnet werden.');}
 return await result;
 }finally{busy=false;}
}
function dmSender(msg,sender){const job=dmJobs.get(sender.tab?.id);if(!job||sender.frameId!==0)return null;try{const u=new URL(sender.url);if(u.origin!==dmOrigin||u.pathname!==dmPath(job.items)||msg.requestId&&msg.requestId!==job.requestId)return null;}catch{return null;}return job;}
async function dmHandle(msg,sender){
 if(msg.type!=='dm_get_job'&&!/^[a-f0-9]{32}$/.test(msg.requestId))return {ok:false};const job=dmSender(msg,sender);if(!job)return {ok:false};
 if(msg.type==='dm_get_job')return job.phase==='ready'?{items:job.items,requestId:job.requestId}:{ok:false};
 if(msg.type==='dm_arm'&&job.phase==='ready'){job.phase='armed';return {ok:true};}
 if(msg.type==='dm_result'){
  const r=msg.result,rows=r?.rows;const valid=job.phase==='armed'&&r?.verified===true&&r.personalized===true&&Number.isInteger(r.httpStatus)&&r.httpStatus>=200&&r.httpStatus<300&&Array.isArray(rows)&&rows.length===job.items.length&&job.items.every(p=>rows.filter(x=>x?.id===p.id&&x.requested===p.amount&&x.accepted===p.amount&&x.ok===true&&Number.isSafeInteger(x.total)&&x.total>=p.amount).length===1);
  await dmFinish(job,valid?'Alle Mengen vom dm-Server bestätigt. Warenkorb manuell prüfen.':`dm: Übernahme nicht bestätigt${Number.isInteger(r?.httpStatus)?' (HTTP '+r.httpStatus+')':''}. Warenkorb prüfen, nicht blind erneut auslösen.`);return {ok:valid};
 }return {ok:false};
}
browser.tabs.onRemoved.addListener(id=>{const job=dmJobs.get(id);if(job)dmFinish(job,'dm-Tab geschlossen. Warenkorb prüfen.');});
