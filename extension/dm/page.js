/* MAIN world: only intercept a confirmed, single native dm POST. No credentials read. */
(()=>{'use strict';
 const logic=window.DodenaDmLogic, native=window.fetch, endpoint='https://cartnext.services.dmtech.com/cart/entries';
 let job=null, state='idle', timer;
 const emit=(type,extra={})=>window.postMessage({channel:'dodena-dm-page-v1',type,requestId:job?.requestId,...extra},location.origin);
 function finish(message,result){clearTimeout(timer);state='done';emit('result',{message,result});}
 function matches(input,init){try{const url=new URL(typeof input==='string'||input instanceof URL?String(input):input.url,location.href);return url.href===endpoint&&String(init?.method??input?.method??'GET').toUpperCase()==='POST';}catch{return false;}}
 window.addEventListener('message',e=>{const d=e.data;if(e.source!==window||e.origin!==location.origin||d?.channel!=='dodena-dm-control-v1'||d.type!=='arm'||state!=='idle')return;try{const items=logic.validate(d.items);if(!/^[a-f0-9]{32}$/.test(d.requestId)||location.pathname!=='/product/grid/'+items.map(x=>x.id).join(','))return;job={items,requestId:d.requestId};state='armed';timer=setTimeout(()=>finish('Zeitlimit: keine Übertragung bestätigt. Warenkorb prüfen.'),60000);emit('armed');}catch{}});
 window.fetch=function(input,init){
  if(state==='idle'||!matches(input,init))return native.apply(this,arguments);
  if(state!=='armed')return Promise.reject(Error('DODENA: erneute Übertragung gesperrt; Warenkorb prüfen.'));
  state='reading';const self=this;clearTimeout(timer);timer=setTimeout(()=>finish('Zeitlimit: Warenkorb prüfen, nicht erneut übertragen.'),30000);
  return logic.readBody(input,init).then(body=>{
   if(state!=='reading')throw Error('Zeitlimit');const rows=logic.rewrite(body,job.items);state='sent';emit('sent');
   // Preserve the actual Request and options, including the site's own session handling.
   return native.call(self,input,{...init,body:JSON.stringify(rows)}).then(response=>{
    response.clone().json().then(data=>{if(state!=='sent')return;const r=logic.summarize(data,rows,response.status);finish(r.verified?'Alle Mengen vom dm-Server bestätigt. Warenkorb prüfen.':`dm HTTP ${response.status}: Übernahme nicht vollständig bestätigt. Warenkorb prüfen.`,r);},()=>{if(state==='sent')finish(`dm HTTP ${response.status}: Antwort nicht lesbar. Warenkorb prüfen.`);}).catch(()=>{if(state==='sent')finish('Serverantwort konnte nicht geprüft werden. Warenkorb prüfen.');});return response;
   });
  }).catch(error=>{if(state!=='done')finish('Anfrage fehlgeschlagen oder blockiert. Warenkorb prüfen; keine automatische Wiederholung.');throw error;});
 };
 // Unsupported transport: block only the armed matching POST, never alter ordinary browsing.
 const open=XMLHttpRequest.prototype.open,send=XMLHttpRequest.prototype.send,meta=new WeakMap();
 XMLHttpRequest.prototype.open=function(method,url){meta.set(this,{method,url});return open.apply(this,arguments);};
 XMLHttpRequest.prototype.send=function(){const m=meta.get(this);if(state!=='idle'&&m&&matches(m.url,{method:m.method})){if(state!=='done')finish('Nicht unterstützter XHR-Transport. Warenkorb prüfen.');throw Error('DODENA: XHR nicht unterstützt');}return send.apply(this,arguments);};
})();
