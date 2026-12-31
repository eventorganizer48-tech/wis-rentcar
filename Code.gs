const ADMIN = 'wiscarter06@gmail.com';
const WEEK = 7 * 86400000;
function doGet(e) {
  return HtmlService.createHtmlOutputFromFile(e.parameter.moderate==='1'?'moderate':'index')
    .setTitle('Wis Rentcar — Surabaya').addMetaTag('viewport','width=device-width, initial-scale=1');
}
function locked_(fn) {
  const lock=LockService.getScriptLock();
  lock.waitLock(10000);
  try { return fn(PropertiesService.getScriptProperties()); }
  finally { lock.releaseLock(); }
}
function approvedReviews() {
  const props=PropertiesService.getScriptProperties().getProperties();
  return Object.keys(props).filter(k=>k.startsWith('public:')).map(k=>JSON.parse(props[k])).sort((a,b)=>a.published-b.published);
}
function submitReview(input) {
  const clean=(s,n)=>typeof s==='string' && s.length<=n?s.trim():'';
  const r={name:clean(input.name,50),city:clean(input.city,50),rating:input.rating,message:clean(input.message,400)};
  if(!r.name || !r.city || !Number.isInteger(r.rating) || r.rating<1 || r.rating>5 || input.message.length>400)throw Error('Data tidak valid');
  return locked_(store=>{
    const now=Date.now(),all=store.getProperties(),url=ScriptApp.getService().getUrl();
    let count=0;
    for(const k of Object.keys(all).filter(k=>k.startsWith('pending:'))){
      const old=JSON.parse(all[k]);
      if(now-old.time>WEEK){store.deleteProperty(k);continue;}
      if(JSON.stringify(old.review)===JSON.stringify(r))return true;
      count++;
    }
    if(!url || count>=60 || now-Number(all.lastSent||0)<15000)throw Error('Coba lagi nanti');
    const key=Utilities.getUuid()+Utilities.getUuid();
    const link=url+'?moderate=1#'+key;
    store.setProperty('pending:'+key,JSON.stringify({time:now,review:r}));
    try {
      MailApp.sendEmail(ADMIN,'Wis Rentcar — Ulasan menunggu persetujuan',
        'Tinjau dan pilih Setujui atau Tolak melalui tautan pribadi berikut. Jangan teruskan tautan ini. Berlaku 7 hari.\n\n'+link+'\n\nUlasan belum ditampilkan di website.');
    } catch(err){store.deleteProperty('pending:'+key);throw Error('Email gagal dikirim');}
    store.setProperty('lastSent',String(now));
    return true;
  });
}
function pending_(store,key) {
  if(typeof key!=='string'||!/^([0-9a-f-]{36}){2}$/i.test(key))throw Error('Tidak valid');
  const row=JSON.parse(store.getProperty('pending:'+key)||'null');
  if(!row||Date.now()-row.time>WEEK)throw Error('Kedaluwarsa');
  return row.review;
}
function previewReview(key){return pending_(PropertiesService.getScriptProperties(),key);}
function decideReview(key,choice){
  return locked_(store=>{
    const r=pending_(store,key);
    if(choice==='approve'){
      store.setProperty('public:'+Utilities.getUuid(),JSON.stringify({...r,published:Date.now()}));
    }else if(choice!=='reject')throw Error('Tidak valid');
    store.deleteProperty('pending:'+key);
    return true;
  });
}
