const env=(key:string)=>Deno.env.get(key) || ''
const headers={'Access-Control-Allow-Origin':env('DASHBOARD_ORIGIN'),'Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info','Access-Control-Allow-Methods':'GET,OPTIONS','Cache-Control':'no-store','Content-Type':'application/json'}
const reply=(status:number,body:unknown)=>new Response(JSON.stringify(body),{headers,status})
Deno.serve(async req=>{
 if(!headers['Access-Control-Allow-Origin'] || req.headers.get('origin')!==headers['Access-Control-Allow-Origin'])return reply(403,{})
 if(req.method==='OPTIONS')return reply(200,{})
 if(req.method!=='GET')return reply(405,{})
 const token=req.headers.get('authorization')||''
 if(!token.startsWith('Bearer '))return reply(401,{})
 try{
 const auth=await fetch(env('SUPABASE_URL')+'/auth/v1/user',{headers:{apikey:env('SUPABASE_ANON_KEY'),Authorization:token},signal:AbortSignal.timeout(8000)})
 if(!auth.ok)return reply(401,{})
 const user=await auth.json()
 const email=user.email?.toLowerCase()
 if(!email||!user.email_confirmed_at||user.app_metadata?.provider!=='google'||!user.identities?.some((x:any)=>x.provider==='google'&&x.identity_data?.email_verified===true&&x.identity_data?.email?.toLowerCase()===email)||!env('APPROVED_EMAILS').toLowerCase().split(',').map(s=>s.trim()).includes(email))return reply(403,{})
 const date=new URL(req.url).searchParams.get('date')||''
 if(!/^20\d\d-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)return reply(400,{})
 if(!env('ERP_KEY')||!env('ERP_SECRET'))return reply(503,{})
 const res=await fetch('https://next.il-sungtech.com/api/method/ilsungtech_erp.api.production_progress.get_report?shift=All&plan_date='+date,{headers:{Authorization:'token '+env('ERP_KEY')+':'+env('ERP_SECRET'),Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(20000)})
 if(!res.ok)return reply(502,{})
 const {message:m}=await res.json()
 if(m?.plan_date!==date||!Number.isFinite(m.kpi?.output)||!Array.isArray(m.hourly)||!Array.isArray(m.line_models))return reply(502,{})
 const {output,eff_st,lines_running,models_running,last_update}=m.kpi
 return reply(200,{date,kpi:last_update?{output,eff_st,lines_running,models_running,last_update}:null,rows:m.line_models.map(({line,model,output}:any)=>({line,model,output})),hours:m.hourly.filter((x:any)=>x.has_data).map(({label,output}:any)=>({label,output}))})
 }catch{return reply(502,{})}
})
