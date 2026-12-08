module.exports=async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Type','application/json');
  if(req.method!=='GET')return res.status(405).json({ok:false});
  const url=process.env.DOOM_GATEWAY_URL,token=process.env.DOOM_GATEWAY_TOKEN;
  if(!url||!token)return res.status(503).json({ok:false,reason:'configuration'});
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
  try{
    const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json','x-doom-internal-token':token},body:JSON.stringify({action:'status',host:false,code:null}),signal:controller.signal});
    const data=await r.json();
    if(!r.ok||!Array.isArray(data.claimed)||typeof data.locked!=='boolean'||typeof data.revealed!=='boolean')return res.status(503).json({ok:false,reason:'upstream'});
    return res.status(200).json({ok:true,service:'doomsday',registration:data.locked?'closed':'open'});
  }catch(e){console.error('Health check failed:',e.message);return res.status(503).json({ok:false,reason:'upstream'});}
  finally{clearTimeout(timer)}
};