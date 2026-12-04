/* Shared pure dm validation and response reconciliation. */
(function(root){
'use strict';
function validate(items){
 if(!Array.isArray(items)||items.length<1||items.length>30)throw Error('1–30 dm-Artikel erforderlich.');
 const seen=new Set();return items.map(x=>{
  if(!x||typeof x.id!=='string'||!/^\d{7}$/.test(x.id)||seen.has(x.id)||!Number.isInteger(x.amount)||x.amount<1||x.amount>99)throw Error('Ungültige DAN oder Packungsmenge.');
  if(x.gtin!==undefined&&(typeof x.gtin!=='string'||!/^\d{8,14}$/.test(x.gtin)))throw Error('Ungültige GTIN.');
  seen.add(x.id);return {id:x.id,amount:x.amount,...(x.gtin?{gtin:x.gtin}:{})};
 });
}
function rewrite(body,items){
 const plan=validate(items), rows=JSON.parse(body), byId=new Map(plan.map(x=>[x.id,x])),seen=new Set();
 if(!Array.isArray(rows)||rows.length!==plan.length)throw Error('dm-Anfrage enthält nicht alle vorgesehenen Artikel.');
 const result=rows.map(r=>{const id=String(r?.dan),p=byId.get(id),gtin=String(r?.productId);if(!p||seen.has(id)||!/^\d{8,14}$/.test(gtin)||(p.gtin&&p.gtin!==gtin)||r.requestedQuantity!==1)throw Error('Unerwartete dm-Artikelkennung oder Ausgangsmenge.');seen.add(id);return {...r,requestedQuantity:p.amount};});
 return result;
}
function summarize(data,rows,status){
 const mods=Array.isArray(data?.cartEntryModifications)?data.cartEntryModifications:[], entries=Array.isArray(data?.cart?.entries)?data.cart.entries:[];
 const result=rows.map(r=>{const m=mods.filter(x=>String(x.productId)===String(r.productId)),e=entries.filter(x=>String(x.productId)===String(r.productId));const n=m[0]?.newQuantity;return {id:String(r.dan),requested:r.requestedQuantity,accepted:Number.isSafeInteger(m[0]?.quantityChange)?m[0].quantityChange:null,total:Number.isSafeInteger(n)?n:null,ok:m.length===1&&e.length===1&&m[0].calculationStatus==='SUCCESS'&&m[0].quantityChange===r.requestedQuantity&&Number.isSafeInteger(n)&&n>=r.requestedQuantity&&e[0].quantity===n};});
 return {httpStatus:status,personalized:data?.cart?.isPersonalized===true,rows:result,verified:status>=200&&status<300&&data?.cart?.isAnonymous===false&&data?.cart?.isPersonalized===true&&result.every(x=>x.ok)};
}
async function readBody(input,init){const b=init?.body;let s;if(typeof b==='string')s=b;else if(b!=null&&(ArrayBuffer.isView(b)||Object.prototype.toString.call(b)==='[object ArrayBuffer]')){if(b.byteLength>65536)throw Error('Body zu groß');s=new TextDecoder('utf-8',{fatal:true}).decode(b);}else if(b!=null&&Object.prototype.toString.call(b)==='[object Blob]'){if(b.size>65536)throw Error('Body zu groß');s=await b.text();}else if(b==null&&typeof input?.clone==='function'){const reader=input.clone().body?.getReader();if(!reader)throw Error('Body fehlt');let size=0;const decoder=new TextDecoder('utf-8',{fatal:true});s='';try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>65536)throw Error('Body zu groß');s+=decoder.decode(value,{stream:true});}s+=decoder.decode();}finally{reader.cancel().catch(()=>{});}}else throw Error('Unbekannter Body');if(s.length>65536)throw Error('Body zu groß');return s;}
const api={validate,rewrite,summarize,readBody};if(typeof module==='object')module.exports=api;else root.DodenaDmLogic=api;
})(globalThis);
