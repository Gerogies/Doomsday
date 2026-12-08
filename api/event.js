const {timingSafeEqual}=require('node:crypto');
const HOST_HEADER='x-doom-internal-token';
function readCookie(req,key){
  const item=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(key+'='));
  if(!item)return null;
  try{return decodeURIComponent(item.slice(key.length+1))}catch{return null}
}
function safeHost(a,b){
  if(typeof a!=='string'||a.length<24||typeof b!=='string')return false;
  return Buffer.byteLength(a)===Buffer.byteLength(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
}
module.exports=async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  if(req.method!=='POST')return res.status(405).json({error:'POST required'});
  try{
    const endpoint=process.env.DOOM_GATEWAY_URL,token=process.env.DOOM_GATEWAY_TOKEN;
    if(!endpoint||!token)return res.status(503).json({error:'Giveaway connection needs configuration'});
    const b=req.body||{},action=b.action||'status';
    if(!['status','claim','lockdown','reveal'].includes(action))return res.status(400).json({error:'Unknown action'});
    const host=safeHost(process.env.HOST_SECRET||'',b.host);
    if(['lockdown','reveal'].includes(action)&&!host)return res.status(403).json({error:'Host access required'});
    const code=readCookie(req,'doom_entry');
    const session=/^[a-f0-9]{32}$/.test(code||'')?code:null;
    const payload={action,host,code:session};
    if(action==='claim'){
      if(session)return res.status(409).json({error:'This browser already has a ticket'});
      if(typeof b.name!=='string'||!b.name.trim()||b.name.trim().length>40||!Number.isInteger(b.ticket)||b.ticket<1||b.ticket>16)return res.status(400).json({error:'Enter a name and select a ticket'});
      payload.name=b.name.trim();payload.ticket=b.ticket;
    }
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),11000);
    let upstream;
    try{upstream=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json',[HOST_HEADER]:token},body:JSON.stringify(payload),signal:controller.signal})}
    finally{clearTimeout(timeout)}
    const raw=await upstream.json();
    if(!upstream.ok)return res.status(upstream.status>=400&&upstream.status<500?upstream.status:502).json({error:raw?.error||'Registration service unavailable'});
    if(action==='claim'&&/^[a-f0-9]{32}$/.test(raw.newCode||'')){
      res.setHeader('Set-Cookie','doom_entry='+raw.newCode+'; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=7776000');
    }
    // Never forward session tokens or winners to unauthorised clients.
    return res.status(200).json({
      host,me:raw.me||null,claimed:Array.isArray(raw.claimed)?raw.claimed:[],
      locked:!!raw.locked,revealed:!!raw.revealed,
      winners:host&&raw.revealed&&Array.isArray(raw.winners)?raw.winners:[]
    });
  }catch(e){console.error('Giveaway gateway error',e.message);return res.status(502).json({error:'Giveaway service temporarily unavailable'});}
};