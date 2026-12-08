const {createClient}=require('@supabase/supabase-js');
const {timingSafeEqual}=require('node:crypto');

function cookie(req,name){
  const pair=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='));
  return pair?decodeURIComponent(pair.slice(name.length+1)):'';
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
    const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
    if(!url||!key)return res.status(503).json({error:'Database connection needs configuration'});
    const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
    const b=req.body||{},action=b.action||'status';
    let newlyClaimedCode=null;
    const host=safeHost(process.env.HOST_SECRET||'',b.host);
    const code=/^[a-f0-9]{32}$/.test(cookie(req,'doom_entry'))?cookie(req,'doom_entry'):null;
    if(action==='lockdown'||action==='reveal'){
      if(!host)return res.status(403).json({error:'Host access required'});
      const {error}=await db.rpc(action==='lockdown'?'doom_lockdown':'doom_reveal');
      if(error)throw Error(error.message);
    } else if(action==='claim'){
      if(host)return res.status(403).json({error:'Host cannot claim a participant ticket'});
      if(typeof b.name!=='string'||!b.name.trim()||b.name.trim().length>40||!Number.isInteger(b.ticket)||b.ticket<1||b.ticket>16)
        return res.status(400).json({error:'Enter a name and select a valid ticket'});
      const {data:existing,error:readError}=await db.from('doom_players').select('code,name,ticket');
      if(readError)throw Error('Unable to access contestants');
      if(code&&existing.some(p=>p.code===code&&p.ticket!==null))return res.status(409).json({error:'This browser already claimed a ticket'});
      if(existing.some(p=>p.name&&p.name.trim().toLowerCase()===b.name.trim().toLowerCase()))return res.status(409).json({error:'That name is already registered'});
      const available=existing.filter(p=>p.ticket===null);
      if(!available.length)return res.status(409).json({error:'All 16 tickets have been claimed'});
      // Existing invitation codes are used internally as opaque browser sessions, not shared links.
      // The SQL procedure serializes claims on the event record and enforces unique ticket numbers.
      let accepted=null,lastError=null;
      for(const p of available.sort(()=>Math.random()-.5)){
        const {error}=await db.rpc('doom_claim',{p_code:p.code,p_name:b.name.trim(),p_ticket:b.ticket});
        if(!error){accepted=p.code;break;}
        lastError=error;
        if(error.code==='23505'||/already claimed|invalid code/i.test(error.message))continue;
        break;
      }
      if(!accepted)throw Error(lastError?.code==='23505'?'Ticket already taken; choose another.':lastError?.message||'Unable to claim ticket');
      newlyClaimedCode=accepted;
      res.setHeader('Set-Cookie','doom_entry='+accepted+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=7776000');
    } else if(action!=='status')return res.status(400).json({error:'Unknown action'});

    const [p,e]=await Promise.all([
      db.from('doom_players').select('code,name,ticket'),
      db.from('doom_event').select('locked,revealed,winners').eq('id',1).single()
    ]);
    if(p.error||e.error)throw Error('Database unavailable or schema not upgraded');
    const me=(newlyClaimedCode||code)?p.data.find(x=>x.code===(newlyClaimedCode||code)):null;
    return res.status(200).json({
      host,me:me&&me.ticket!==null?{name:me.name,ticket:me.ticket}:null,
      claimed:p.data.filter(x=>x.ticket!==null).map(x=>({name:x.name,ticket:x.ticket})),
      locked:!!e.data.locked,revealed:!!e.data.revealed,
      winners:host&&e.data.revealed?e.data.winners:[],
    });
  }catch(err){
    console.error('Doomsday event error:',err.message);
    return res.status(400).json({error:err.message||'Request failed'});
  }
};
