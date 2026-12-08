const {createClient}=require('@supabase/supabase-js');
const {timingSafeEqual}=require('crypto');
module.exports=async(req,res)=>{
res.setHeader('Cache-Control','no-store');
if(req.method!=='POST')return res.status(405).json({error:'POST required'});
try{
const db=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}});
const b=req.body||{}; const secret=process.env.HOST_SECRET||''; const supplied=String(b.host||''); const host=secret.length>=24&&Buffer.byteLength(secret)===Buffer.byteLength(supplied)&&timingSafeEqual(Buffer.from(secret),Buffer.from(supplied));
if(b.action==='lockdown'){if(!host)return res.status(403).json({error:'Host access required'});const {error}=await db.rpc('doom_lockdown');if(error)throw Error(error.message);}
if(b.action==='reveal'){if(!host)return res.status(403).json({error:'Host access required'});const {error}=await db.rpc('doom_reveal');if(error)throw Error(error.message);}
if(b.action==='claim'){if(!/^[a-f0-9]{32}$/.test(b.code||'')||typeof b.name!=='string'||!b.name.trim()||b.name.length>40||!Number.isInteger(b.ticket)||b.ticket<1||b.ticket>16)return res.status(400).json({error:'Invalid entry'});const {error}=await db.rpc('doom_claim',{p_code:b.code,p_name:b.name.trim(),p_ticket:b.ticket});if(error)throw Error(error.code==='23505'?'Ticket already taken. Choose another.':error.message);}
const [p,e]=await Promise.all([db.from('doom_players').select('code,name,ticket'),db.from('doom_event').select(host?'locked,revealed,winners':'locked,revealed').eq('id',1).single()]);if(p.error||e.error)throw Error('Database unavailable');
const players=p.data, event=e.data, me=players.find(x=>x.code===b.code);if(!host&&!me)return res.status(403).json({error:'Invalid invitation code'});
return res.json({host,me:me?{name:me.name,ticket:me.ticket}:null,claimed:players.filter(x=>x.ticket!==null).map(x=>({ticket:x.ticket,name:x.name})),locked:event.locked,revealed:host&&event.revealed,winners:host&&event.revealed?event.winners:[],invites:host?players.map(x=>({code:x.code,name:x.name,ticket:x.ticket})):undefined});
}catch(e){return res.status(400).json({error:e.message||'Request failed'});}
};
