// The overview owns its requests. Leaving it invalidates pending work and charts.
const board=(()=>{
 const titles=['Doanh thu, chi phí và lợi nhuận','Biên lợi nhuận và dự báo','Sản lượng kế hoạch và thực tế','Xu hướng hiệu suất ST%','Cơ cấu nhân lực và biến động nhân lực','Tỷ lệ lỗi OQC','Biến động Material Loss','Cơ cấu chi phí trên doanh thu']
 const blue='#164eaa',green='#008561',orange='#df7928',red='#d95551',teal='#19846e'
 const palette=[blue,green,orange,'#9caabb',teal]
 const finite=Number.isFinite
 const ratio=(x,y)=>finite(x)&&y>0?100*x/y:null
 const number=x=>finite(x)?x.toLocaleString('vi-VN',{maximumFractionDigits:2}):'—'
 let observer,library,install,anchor='',periodIndex=2,charts=[]
 window.addEventListener('beforeinstallprompt',e=>{
  e.preventDefault();install=e
  if($('installApp'))$('installApp').hidden=false
 })
 function loadLibrary(){
  if(!library)library=new Promise((resolve,reject)=>{
   const script=document.createElement('script')
   script.src='./chart.js';script.onload=resolve
   script.onerror=()=>{library=null;reject(Error())}
   document.head.append(script)
  })
  return library
 }
 function stop(){
  observer?.disconnect()
  charts.forEach(c=>c.destroy());charts=[]
 }
 function bounds(d,i){
  const monday=day(d,1-(new Date(d).getUTCDay()||7))
  const quarter=d.slice(0,5)+String(Math.floor((Number(d.slice(5,7))-1)/3)*3+1).padStart(2,'0')+'-01'
  const a=[d,monday,first(d),d.slice(0,4)+'-01-01',start,quarter][i]
  const until=[d,day(monday,6),d,d.slice(0,4)+'-12-31',end,last(day(quarter,65))][i]
  const limit=i===2?day(today,-1):today
  return [a,until>limit?limit:until]
 }
 function recentWeeks(end,count=5){
  const monday=day(end,-((new Date(end).getUTCDay()+6)%7))
  return Array.from({length:count},(_,i)=>{
   const start=day(monday,-7*(count-1-i))
   return dates(start,i===count-1?end:day(start,6))
  })
 }
 function groups(ds,key){
  const map=new Map()
  for(const d of ds){
   const k=key(d)
   if(!map.has(k))map.set(k,[])
   map.get(k).push(d)
  }
  return [...map.values()]
 }
 const lossNumber=n=>Math.abs(n)<.5?'0':n.toLocaleString('vi-VN',{maximumFractionDigits:0})
 // All steps use source precision. Round only when painting the chart.
 function savingNote(pending){
  const check=pending.savingCheck
  if(!check||check.version!==3)return 'API chưa trả thông tin đối chiếu Saving v3.'
  if(check.status==='source_error')return 'NextERP báo lỗi nguồn Saving.'
  if(check.status==='empty')return 'NextERP chưa trả phân loại Saving cho kỳ chốt.'
  if(check.status==='invalid')return 'Chi tiết Saving thiếu số tiền hợp lệ.'
  const fields=[['Tổng',pending.totals.saving],['Theo loại',check.amount],['Đã khớp',check.matched],['Tồn dương',check.positive]]
  return 'Chưa khớp · '+fields.filter(([,v])=>Number.isFinite(v)).map(([k,v])=>k+' '+lossNumber(v)).join(' · ')
 }
 function lossSteps(loss,parts){
  const savings=[
   ['QC Rework',parts?.rework],
   ['Vendor Support',parts?.vendor],
   ['Unplan Samsung',parts?.unplan],
   ['Claim Fee',parts?.claim],
   ['Saving khác',parts?.other],
   ['Dùng tồn dương',parts?.positive]
  ].filter(([,amount])=>amount!==undefined)
  const detailed=savings.length>0&&savings.every(([,v])=>Number.isFinite(v)&&v>=0)&&
   Math.abs(savings.reduce((n,[,v])=>n+v,0)-loss.saving)<0.005
  const steps=[['Đầu kỳ',loss.opening],['Phát sinh',loss.issued]]
  if(detailed){
   for(const [name,value] of savings)if(value>0)steps.push([name,-value])
  }else steps.push(['Saving',-loss.saving])
  if(Number.isFinite(loss.offset)&&loss.offset!==0)steps.push(['Offset',-loss.offset])
  if(Number.isFinite(loss.adjust)&&loss.adjust!==0)steps.push(['Điều chỉnh',loss.adjust])
  let level=0
  const values=steps.map(([,delta])=>[level,level+=delta])
  values.push([0,loss.current])
  return {labels:[...steps.map(([name])=>name),'Cuối kỳ'],values,detailed}
 }
 const staffLabels=['Chính thức','Thời vụ dài hạn','Thời vụ ngắn hạn','Hướng nghiệp (SV)']
 const staffColors=['#327fa5','#288773','#e39a39','#9c8aca']
 function staffGroup(type){
  const key=String(type).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replaceAll('đ','d').replace(/[^a-z0-9]/g,'')
  if(/^(ct|chinhthuc|nvct|nhanvienchinhthuc|permanent|regular|fulltime)$/.test(key))return 0
  if(/^(tvnh|tvnganhan|thoivunganhan|shortterm(temp(orary)?)?|temporaryshortterm)$/.test(key))return 2
  if(/^(sv|hn|sinhvien|huongnghiep|huongnghiepsinhvien|sinhvienhuongnghiep|student|intern|vocational)$/.test(key))return 3
  // All remaining ERP contract types belong to long-term temporary staff.
  return 1
 }
 function staffing(report){
  const rows=report?.structure??report?.rows
  if(!rows?.length)return null
  const counts=staffLabels.map(()=>0)
  for(const row of rows){
   const n=report.structure?row.active:row.working+row.off
   if(!Number.isSafeInteger(n)||n<0)return null
   counts[staffGroup(row.type)]+=n
  }
  return counts
 }
 function stValues(shifts,total){
  const team=letter=>{
   const matches=shifts.filter(s=>String(s?.team).trim().toUpperCase().replace(/^(CA|TEAM|SHIFT)[ _-]*/,'')===letter)
   return matches.length===1?matches[0].eff_st:null
  }
  return [team('A'),team('C'),total?.eff_st]
 }
 function mean(values){
  const valid=values.filter(Number.isFinite)
  return valid.length?sum(valid)/valid.length:null
 }
 function oqcRate(rows){
  const counts=rows.map(r=>[r?.ng??r?.defective,r?.output??r?.inspected])
  if(!counts.every(pair=>pair.every(finite)))return null
  return ratio(sum(counts.map(r=>r[0])),sum(counts.map(r=>r[1])))
 }
 function mount(toggle){
  data=readLocal('cost',data)
  const mobileNames=['Tổng quan','Phân tích','Tác vụ','Tài chính','Sản xuất','Chất lượng','Loss','Nhân lực','Quản trị']
  document.querySelectorAll('#nav button').forEach((btn,i)=>{
   const full=btn.lastChild.textContent
   btn.lastChild.remove()
   btn.insertAdjacentHTML('beforeend','<span class="wideName">'+full+'</span><span class="shortName">'+mobileNames[i]+'</span>')
  })
  const demo=sample,when=anchor||today
  const byWorkDate=periodIndex===0||periodIndex===1
  if(periodIndex===4)mode=5
  const [a,b]=bounds(when,periodIndex),days=b<a?[]:dates(a,b)
  const root=document.createElement('section')
  root.id='tower'
  $('app').replaceChildren(root)
  const id=revision,valid=()=>authorized&&root.isConnected&&revision===id
  const periods=['Ngày','Tuần','Tháng','Năm','Tùy chọn','Quý']
  const controls=each([0,1,2,5,3,4],i=>'<button data-period="'+i+'" aria-pressed="'+(i===periodIndex)+'">'+periods[i]+'</button>')
  root.innerHTML=`<div class="tbar"><div class="tperiod">${controls}</div>
  <input type="date" aria-label="Ngày trong kỳ" min="2020-01-01" max="${today}" value="${when}" ${periodIndex===4?'hidden':''}>
  <details><summary>Thêm</summary><div><button onclick="resetOverview();draw()">Cập nhật</button>
  <button id="installApp">Cài ứng dụng</button>
</div></details></div>
  ${periodIndex===4?rangeForm():''}
  <div class="tdate">${range(a,b)} · ${demo?'Mô phỏng':periodIndex===2?'Kế hoạch theo Plan Date & dữ liệu đã nhập':'GMES & dữ liệu đã nhập'} · VND${byWorkDate&&!demo?' · Chi phí theo ngày làm việc':''}</div>
  <div class="tkpis">${each(['Doanh thu','Chi phí','Lợi nhuận','Biên lợi nhuận'],t=>'<div>'+t+'<strong>…</strong></div>')}</div>
  <div id="tprebuild" aria-live="polite"></div>
  <div class="tgrid"><section id="twarn"><h2>Cảnh báo quản trị</h2><div aria-live="polite"></div></section>
  ${each(titles,(t,i)=>`<article data-index="${i}"><h2><span>0${i+1}</span>${t}</h2><button aria-label="Chi tiết ${t}" disabled><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/></svg></button><div class="plot">Đang tải…</div><div class="tnote"></div></article>`)}</div>`
  root.querySelectorAll('.tperiod button').forEach(el=>el.onclick=()=>{
   periodIndex=Number(el.dataset.period);if(periodIndex===2)anchor='';mode=periodIndex===4?5:0;draw()
  })
  root.querySelector('input').onchange=e=>{
   if(e.target.value&&e.target.validity.valid){anchor=e.target.value;draw()}
  }
  $('installApp').hidden=matchMedia('(display-mode: standalone)').matches
  $('installApp').onclick=async()=>{
   if(!install)return alert('iPhone/iPad: mở bằng Safari → Chia sẻ → Thêm vào Màn hình chính. Android hoặc máy tính: mở menu Chrome/Edge → Cài đặt ứng dụng hoặc Tạo lối tắt.')
   await install.prompt();install=null
  }
  if(b<a){
   root.querySelector('.tdate').textContent='Tháng này chưa có ngày sản xuất đã kết thúc (D−1).'
   root.querySelector('.tkpis').remove()
   root.querySelector('.tgrid').remove()
   return
  }
  if(periodIndex===2&&when===today)root.querySelector('.tdate').append(' · Chốt D−1')
  const warnings=new Map()
  function warn(k,msg,color=orange){
   if(!valid())return
   if(msg)warnings.set(k,[msg,color])
   else warnings.delete(k)
   root.querySelector('#twarn div').innerHTML=each([...warnings.values()],([s,c])=>'<p style="--flag:'+c+'">'+esc(s)+'</p>')||'Chưa ghi nhận cảnh báo từ dữ liệu đã tải.'
  }
  warn('loading','Đang kiểm tra dữ liệu…',blue)
  const goals=demo?[60,.3]:monthlyGoals(b.slice(0,7))
  const viewCosts=byWorkDate?workDateCosts:accountingCosts
  const months=groups(days,d=>d.slice(0,7))
  const multiMonth=[3,5].includes(periodIndex)
  const byWeek=!multiMonth&&(days.length>9||periodIndex===2)
  const buckets=periodIndex===2?recentWeeks(b):multiMonth?months:byWeek?groups(days,wk):days.map(d=>[d])
  const label=ds=>periodIndex===2?wk(ds[0])+' · '+short(ds[0]).slice(0,5):multiMonth?'T'+Number(ds[0].slice(5,7)):byWeek?wk(ds[0]).slice(5):short(ds[0]).slice(0,5)
  const labels=buckets.map(label)
  const reports=[]
  async function finance(){
   if(!demo)for(const ds of months){
    if(!valid())return
    const r=await (periodIndex===2?reportPlanRange:reportRange)(ds[0],ds.at(-1),id).catch(()=>null)
    if(!r){warn('api',periodIndex===2?'Không đọc được doanh thu kế hoạch.':'Không đọc được doanh thu GMES.',red);break}
    reports.push(r)
   }
   if(!valid())return
   const daily=new Map(reports.flatMap(r=>r.daily.map(x=>[x.date,x.amount])))
   const complete=reports.length===months.length
   const missing=sum(reports.map(r=>r.missing||0))
   const amounts=ds=>{
    const from=ds[0],to=ds.at(-1)
    const costs=demo?calc(from,to):viewCosts(from,to)
    const base=ds===days?sum(reports.map(r=>r.amount)):months.includes(ds)?reports[months.indexOf(ds)]?.amount:sum(ds.map(d=>daily.get(d)||0))
    const v=demo?sum(ds.map(liveRev)):complete?revenueFor(from,to,base).total:null
    const c=demo?sum(costs.cost):costs.total
    const p=finite(v)&&finite(c)&&(!missing||base>0)?v-c:null
    return {v,c,p,m:ratio(p,v),costs}
   }
   const total=amounts(days),{v,c,p,m,costs}=total
   root.querySelectorAll('.tkpis strong').forEach((el,i)=>{
    const x=[v,c,p,m][i]
    el.textContent=x==null?'—':i===3?number(x)+'%':money(x)
    if(x<0||i===3&&x!=null&&x<20)el.style.color=red
   })
   if(missing){
    const message=number(missing)+(periodIndex===2?' EA thiếu giá kế hoạch':' EA thiếu giá GMES')
    root.querySelector('.tdate').append(' · Tạm tính · '+message)
    warn('price',message+'. '+(p==null?'Chưa đủ dữ liệu tính lợi nhuận.':'Lợi nhuận tạm tính theo doanh thu đã ghi nhận.'),red)
   }
   if(v>0&&!costs.missing&&c!=null&&(costs.cost[0]+costs.cost[2])/v>=.55)warn('pay','Lương và bảo hiểm chiếm từ 55% doanh thu.')
   if(costs.mealSources?.length)warn('meal','Suất ăn tạm tính theo ngày '+costs.mealSources.map(d=>short(d)).join(', ')+'.')
   if(costs.missing||c==null){
    warn('cost',(c==null?'Chưa nhập chi phí. ':'Chi phí và lợi nhuận tạm tính. ')+(costs.gaps?.length?'Thiếu '+costs.gaps.join(' · '):''))
    root.querySelector('.tdate').append(' · Chi phí chưa đầy đủ')
   }
   if(m!=null&&m<20)warn('margin','Biên lợi nhuận '+number(m)+'% dưới mục tiêu 20%.',red)
   warn('loading')
   const detailOK=demo||buckets===months||reports.every(r=>Math.abs(sum(r.daily.map(x=>x.amount))-r.amount)<1)
   let rows=detailOK?buckets.map(amounts):[]
   if(periodIndex===2)rows=await Promise.all(buckets.map(async ds=>{
    if(!valid())return {v:null,c:null,p:null,m:null}
    const from=ds[0],to=ds.at(-1)
    const reports=demo?null:await Promise.all(groups(ds,d=>d.slice(0,7)).map(part=>reportPlanRange(part[0],part.at(-1),id).catch(()=>null)))
    const base=demo?sum(ds.map(liveRev)):reports.every(Boolean)?sum(reports.map(r=>r.amount)):null
    const v=demo?base:revenueFor(from,to,base).total
    const costs=demo?calc(from,to):viewCosts(from,to)
    const c=demo?sum(costs.cost):costs.total,p=finite(v)&&finite(c)?v-c:null
    return {v,c,p,m:ratio(p,v),costs}
   }))
   return {total,rows,missing}
  }
  const financial=finance()
  if(periodIndex===2&&!demo){
   const target=root.querySelector('#tprebuild')
   target.innerHTML=prebuildHTML(null,false,true)
   readPrebuild(a,b,valid).then(result=>{if(valid())target.innerHTML=prebuildHTML(result,false,true)})
    .catch(()=>{if(valid())target.innerHTML=prebuildHTML({error:true},false,true)})
  }

  const monthlyPoints=multiMonth
  const points=buckets.map(ds=>ds.at(-1))
  const closingLabel=monthlyPoints?labels.at(-1):short(b).slice(0,5)
  // Check the closing date immediately, even if the charts are below the fold.
  const cache=new Map()
  // Share daily totals between production and ST and cap concurrent ERP reads.
  let running=0
  const pendingReads=[]
  function pump(){
   while(running<4&&pendingReads.length){
    const {d,shift,resolve}=pendingReads.shift()
    if(!valid()){resolve(null);continue}
    running++
    readKpi(d,shift).then(resolve,()=>resolve(null)).finally(()=>{running--;pump()})
   }
  }
  function kpi(d,shift){
   const key=d+shift
   if(!cache.has(key))cache.set(key,new Promise(resolve=>{pendingReads.push({d,shift,resolve});pump()}))
   return cache.get(key)
  }
  const scope=monthlyPoints?'Theo tháng':byWeek?'Theo tuần':'Theo ngày'
  const readKpi=async(d,shift)=>{
   const response=await api(d,true,{period:monthlyPoints?'month':'day',shift}).catch(()=>null)
   if(response?.shift!==shift)return null
   if(shift!=='All'||monthlyPoints||!valid())return {...response.kpi,team:response.team}
   const plan=await api(d,true,{report:'line-confirm'}).catch(()=>null)
   const idle=!response.kpi&&response.hours?.length===0&&response.rows?.length===0&&plan?.lineConfirm===0
   return {...response.kpi,output:idle?0:response.kpi?.output,target:plan?.lineConfirm??null}
  }
  const reportFailures=new Map(),reportReads=new Map()
  function readReport(report,d){
   const key=report+':'+d
   if(reportReads.has(key))return reportReads.get(key)
   const task=fetchReport(report,d).then(value=>{if(!value)reportReads.delete(key);return value})
   reportReads.set(key,task);return task
  }
  async function fetchReport(report,d){
   if(demo||!valid()||!operations.supports(availableReports,report))return null
   let timeout
   const result=await Promise.race([
    api(d,false,{report}),
    new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Report timeout')),35000)})
   ]).catch(error=>{reportFailures.set(report,error);return null}).finally(()=>clearTimeout(timeout))
   if(result)reportFailures.delete(report)
   return result?.date===d&&result[report]?.date===d?result[report]:null
  }
  const pendingDate=new Date(Date.now()+7*3600000).toISOString().slice(0,10)
  const pendingReport=readReport('pending',pendingDate).then(r=>r||readReport('pending',pendingDate))
  const quality=readReport('quality',b)
  quality.then(q=>{
   const rate=demo ? .8 : q?.rate,goal=demo ? .3 : q?.goal
   if(finite(rate)&&finite(goal)&&rate>goal)warn('oqc','OQC '+short(b)+' vượt '+number(goal)+'%.',red)
  })
  if(!demo){
   kpi(b,'All').then(k=>{
    if(k?.target>0&&finite(k.output)&&k.output<k.target)warn('qty','Sản lượng '+closingLabel+' đạt '+number(k.output/k.target*100)+'% kế hoạch.')
    if(finite(k?.eff_st)&&k.eff_st<goals[0])warn('st','ST '+closingLabel+' dưới '+number(goals[0])+'%.',red)
   })
  }else{
   const j=points.length-1
   if(34500+Math.round(Math.sin(j*2)*2100)<36000)warn('qty','Sản lượng chưa đạt kế hoạch.')
   if(49+j*1.4<60)warn('st','Có ca chưa đạt mục tiêu ST 60%.',red)
  }
  const series=(name,values,color)=>({name,values,color})
  const target=(n,x)=>series('Mục tiêu',Array(n).fill(x),orange)
  async function spec(i){
   if(i===0||i===1||i===7){
    const result=await financial
    if(!result)return
    const {rows,total:{costs,v,p,m}}=result
    if(i===7){
     if(result.missing&&!(v>0))return {note:'Chưa có doanh thu dương để tính tỷ trọng chi phí · '+number(result.missing)+' EA thiếu giá GMES.'}
     if(!(v>0)||p==null||costs.cost.some(x=>x<0))return {note:'Chưa có doanh thu và chi phí hợp lệ để lập cơ cấu.'}
     const [pay,fixed,insurance,meal]=costs.cost
     const amounts=[pay+insurance,meal,fixed,p],shares=amounts.map(x=>ratio(x,v))
     const values=shares.map(x=>Math.max(0,x))
     return {type:'doughnut',warning:result.missing||costs.missing?'Tạm tính':'',labels:['Lương & BH','Suất ăn','Chi phí cố định','Lợi nhuận'],values,amounts,shares,center:number(m)+'%',note:(result.missing?'Tạm tính · '+number(result.missing)+' EA thiếu giá GMES · ':'')+(costs.missing?'Tạm tính theo chi phí đã ghi nhận · ':'')+(p<0?'Chi phí vượt doanh thu · Lợi nhuận âm':'% doanh thu')}

    }
    if(!rows.length)return {note:'Chưa có dữ liệu chi tiết khớp với tổng kỳ.'}
    if(i===0)return {labels,note:result.missing?'Triệu VND · Tạm tính theo doanh thu đã ghi nhận':'Triệu VND',sets:['v','c','p'].map((key,j)=>series(['Doanh thu','Chi phí','Lợi nhuận'][j],rows.map(r=>r[key]==null?null:r[key]/1e6)))}
    const horizon=b
    const future=horizon>b?groups(dates(a,horizon),wk):buckets
    const forecastLabels=future===buckets?labels:future.map(ds=>wk(ds[0]).slice(5))
    let provisional=!!result.missing
    let forecast=future.map((r,j)=>demo?16+6*(j+1)/future.length:null)
    if(!demo&&!monthlyPoints&&months.length===1&&Object.keys(data).some(k=>/^20\d\d-\d\d-\d\d$/.test(k))){
     const forecastStart=periodIndex===2?buckets[0][0]:a
     const fc=await fetchForecast(forecastStart,future.at(-1).at(-1),valid).catch(()=>null)
     if(!valid())return
     if(fc){
      const plan=forecastRows(projectDays(forecastStart,future.at(-1).at(-1),fc.weeks,fc.outputs,fc.actual),fc)
      provisional ||= !!fc.missing||plan.some(r=>!r.actual&&r.source?.missingQty)
      const bases=new Map(plan.map(r=>[r.d,r.base]))
      forecast=future.map(ds=>{
       const part=plan.filter(r=>ds.includes(r.d))
       if(part.some(r=>r.qty==null||r.amount==null))return null
       if(provisional&&!part.some(r=>r.amount>0))return null
       const revenue=revenueFor(ds[0],ds.at(-1),part.every(r=>Number.isFinite(r.amount))?sum(part.map(r=>r.amount)):null).total
       const cost=viewCosts(ds[0],ds.at(-1),bases)
       return cost.missing||cost.total==null?null:ratio(revenue-cost.total,revenue)
      })
     }
    }
    return {type:'line',labels:forecastLabels,warning:provisional?'Tạm tính · Thiếu giá':'',note:(provisional?'Tạm tính · Thiếu giá · ':'')+(forecast.some(finite)?'% · Dự báo theo kế hoạch sản lượng':'% · Chưa có dự báo cho kỳ này'),sets:[series('Thực tế',rows.map(r=>r.m)),series('Dự báo',forecast),target(future.length,20)]}
   }
   if(i===2||i===3){
    const values=[]
    for(const [j,ds] of buckets.entries()){
     if(!valid())return
     const datesToRead=monthlyPoints?[ds.at(-1)]:ds
     if(demo){
      const scale=ds.length
      values.push(i===2?[36000*scale,(34500+Math.round(Math.sin(j*2)*2100))*scale]:[52+j*1.6,49+j*1.4,50+j*1.55])
     }else if(i===2){
      const reports=await Promise.all(datesToRead.map(d=>kpi(d,'All')))
      values.push(['target','output'].map(key=>reports.every(r=>finite(r?.[key]))?sum(reports.map(r=>r[key])):null))
     }else{
      const daysST=await Promise.all(datesToRead.map(async d=>{
       const [dayShift,nightShift,total]=await Promise.all(['Day','Night','All'].map(s=>kpi(d,s)))
       return stValues([dayShift,nightShift],total)
      }))
      values.push([0,1,2].map(k=>mean(daysST.map(v=>v[k]))))
     }
    }
    const [x,y]=values.at(-1)
    if(i===2&&x>0&&finite(y)&&y<x)warn('qty','Sản lượng '+labels.at(-1)+' đạt '+number(y/x*100)+'% kế hoạch.')
    if(i===3&&[x,y].some(n=>finite(n)&&n<goals[0]))warn('st','ST có ca dưới '+number(goals[0])+'% trong '+labels.at(-1)+'.',red)
    const sets=(i===2?['Kế hoạch','Thực tế']:['Ca A','Ca C','Total']).map((name,k)=>series(name,values.map(v=>v[k]??null),[blue,green,'#7456c7'][k]))
    if(i===3)sets.push(target(points.length,goals[0]))
    const missingTeam=i===3&&sets.slice(0,2).some(s=>!s.values.some(finite))
    return {type:i===2?'bar':'line',labels,sets,warning:i===3?(missingTeam?'Thiếu mã ca hoặc ST từ ERP':''):undefined,note:scope+(i===2?' · EA':byWeek?' · ST% bình quân các ngày có dữ liệu':' · ST%')+(missingTeam?' · Thiếu mã ca hoặc ST từ ERP':'')}
   }
   if(i===4){
    if(!demo&&!operations.supports(availableReports,'manpower'))return {note:'Máy chủ chưa bật báo cáo nhân lực.'}
    const rows=[],sources=new Set(),asOf=[],fallback=[]
    let error='',missing=0
    for(const [j,ds] of buckets.entries()){
     let row=null,stamp=ds.at(-1)
     if(demo)row=[400+j*20,180+j*5,320-j*22,100-j*3]
     else for(const d of [...ds].reverse()){
      if(!valid())return
      let r
      try{
       const response=await api(d,true,{report:'manpower'})
       if(response?.date!==d||response.manpower?.date!==d)throw Error()
       r=response.manpower
      }catch(e){
       if(!valid())return
       const reason={401:'Phiên đăng nhập đã hết hạn',403:'Không có quyền xem nhân lực',501:'Máy chủ chưa bật báo cáo nhân lực',429:'Quá nhiều yêu cầu, vui lòng thử lại'}[e.status]
       if(reason)return {note:reason+' ('+e.status+')'}
       error='Không đọc được báo cáo ngày '+short(d)+(Number.isInteger(e.status)?' (HTTP '+e.status+')':'')
       if(e.status!==502&&e.status!==404)break
       // A missing daily attendance file can result in a gateway error.
       // Limit failed probes on long monthly series, never cross a bucket boundary.
       if(ds.length>7&&index(ds.at(-1))-index(d)>=6)break
       continue
      }
      row=staffing(r)
      if(row){
       stamp=d
       sources.add(r.structure?'Tất cả ca':r.scopeLabel||'Theo báo cáo ERP')
       break
      }
     }
     if(!row)missing++
     else if(stamp!==ds.at(-1))fallback.push(labels[j]+' '+short(stamp).slice(0,5))
     rows.push(row);asOf.push(row?short(stamp):'—')
    }
    if(missing===rows.length)return {note:error||'Không có báo cáo nhân lực trong kỳ đã chọn.'}
    const totals=rows.map(r=>r?sum(r):null)
    const shares=rows.map((r,j)=>r?ratio(r[2],totals[j]):null)
    const scopeText=demo?'Tất cả ca':[...sources].join(' / ')
    const warning=missing?'Thiếu '+missing+' kỳ'+(error?' · '+error:''):''
    const note=scopeText+' · Ngắn hạn '+labels.at(-1)+' '+(shares.at(-1)==null?'—':number(shares.at(-1))+'%')+
     (fallback.length?' · Chốt '+fallback.join(', '):'')+
     (warning?' · '+warning:'')
    return {labels,stacked:true,note,warning,totals,shares,asOf,sets:staffLabels.map((name,k)=>series(name,rows.map(r=>r?.[k]??null),staffColors[k]))}
   }
   if(i===5){
    const q=await quality
    // Compare all five recent weeks against the selected month, even across years.
    const oqcSeries=values=>[
     series('Lỗi OQC',values),
     periodIndex===2?target(buckets.length,demo?goals[1]:window.oqcTarget(when)):
      series('Mục tiêu',buckets.map(ds=>demo?goals[1]:window.oqcTarget(ds.at(-1))),orange)
    ]
    const needed=new Set(buckets.flat()),countedDates=new Set(buckets.filter(ds=>ds.length>1).flat()),history=new Map()
    const counted=row=>finite(row?.ng??row?.defective)&&finite(row?.output??row?.inspected)
    const merge=report=>{
     for(const row of report?.daily||[]){
      if(needed.has(row.date)&&!row.model&&(!history.has(row.date)||!counted(history.get(row.date))&&counted(row)))history.set(row.date,row)
     }
     if(needed.has(report?.date))history.set(report.date,report)
    }
    merge(q)
    const ready=date=>{const r=history.get(date);return !!r&&(countedDates.has(date)?counted(r):finite(r.rate)||counted(r))}
    const model=loading=>{
     const values=buckets.map((ds,j)=>demo ? .8-j*.04+.2*Math.sin(j*1.4) : ds.every(ready)?ds.length===1?history.get(ds[0])?.rate??oqcRate([history.get(ds[0])]):oqcRate(ds.map(d=>history.get(d))):null)
     const known=values.filter(finite).length
     const warning=loading?'Đang bổ sung lịch sử ('+known+'/'+buckets.length+' kỳ)':known<buckets.length?'Thiếu dữ liệu '+(buckets.length-known)+' kỳ':''
     return {type:'line',oqc:true,labels,loading,warning,note:scope+' · % lỗi OQC trên sản lượng'+(warning?' · '+warning:''),sets:oqcSeries(values)}
    }
    if(monthlyPoints){
     const values=Array(buckets.length).fill(null);let cursor=0
     async function worker(){
      while(cursor<buckets.length&&valid()){
       const i=cursor++,d=buckets[i].at(-1)
       values[i]=demo ? .8 : (d===b?q:await readReport('quality',d))?.mtdRate??null
      }
     }
     await Promise.all([worker(),worker()])
     return {type:'line',oqc:true,labels,warning:'',note:scope+' · % lỗi OQC trên sản lượng',sets:oqcSeries(values)}
    }
    if(demo||[...needed].every(ready))return model(false)
    const initial=model(true)
    initial.enrich=async publish=>{
     const queue=[...needed].sort().reverse();let cursor=0
     async function worker(){
      while(cursor<queue.length&&valid()){
       const date=queue[cursor++]
       if(ready(date))continue
       const report=await readReport('quality',date)
       if(!valid())return
       if(report)merge(report)
       publish(model(true))
      }
     }
     await Promise.all([worker(),worker()])
     if(valid())publish(model(false))
    }
    return initial
   }
   const pending=await pendingReport
   const loss=pending?.totals
   if(!demo&&(!loss||pending.currency!=='USD')){
    const error=reportFailures.get('pending'),reasons={PENDING_PERIOD:'ERP trả về loại kỳ khác kỳ yêu cầu.',PENDING_START_DATE:'Ngày bắt đầu kỳ ERP khác ngày 01 của tháng.',PENDING_END_DATE:'Ngày kết thúc ERP khác ngày đang chọn.',PENDING_CODES:'Cấu trúc chi tiết mã từ ERP không khớp.',PENDING_CURRENCY:'Đơn vị tiền từ ERP khác USD.',PENDING_BALANCE:'Tổng đầu kỳ, phát sinh và giảm loss chưa khớp số cuối kỳ.',PENDING_TIMEOUT:'ERP trả báo cáo quá thời gian chờ.',PENDING_SCHEMA:'Cấu trúc dữ liệu ERP chưa khớp bộ đọc.'}
    const period=error?.pendingPeriod,validDate=d=>typeof d==='string'&&/^20\d\d-\d\d-\d\d$/.test(d)
    const range=validDate(period?.from)&&validDate(period?.to)?' Kỳ ERP: '+short(period.from)+' → '+short(period.to)+'.':''
    return {note:'Không tải được Pending Loss hiện tại ngày '+short(pendingDate)+'. '+(reasons[error?.code]||(error?.code?.startsWith('PENDING_HTTP_')?'ERP từ chối hoặc không xử lý được yêu cầu ('+error.code.slice(-3)+').':'Chưa nhận được phản hồi hợp lệ từ nguồn.'))+range+' '+(error?.code?'Mã '+error.code+'. ':'')+'Bấm Cập nhật để thử lại.'}
   }
   if(pending?.warning)warn('loss',pending.warning)
   const {labels:lossLabels,values,detailed}=lossSteps(
    demo?{opening:800,issued:400,saving:300,current:900}:loss,
    demo?{rework:120,vendor:100,unplan:80}:pending.savingParts)
   const note='Pending Loss hiện tại · Lũy kế tháng đến '+short(pending?.date||pendingDate)+(demo?' · triệu VND':' · USD')+
    (!detailed&&loss.saving?' · '+savingNote(pending):'')
   return {water:true,labels:lossLabels,note,warning:!detailed&&loss.saving?savingNote(pending):"",sets:[series('Loss',values,values.map(([from,to],j)=>!j||j===values.length-1?'#347ea4':to>from?red:teal))]}
  }
  observer=new IntersectionObserver(entries=>{
   for(const entry of entries)if(entry.isIntersecting){
    const el=entry.target
    observer.unobserve(el)
    Promise.all([spec(+el.dataset.index),loadLibrary()]).then(([model])=>{
     if(!valid())return
     render(el,model||{note:'Chưa có dữ liệu. Nhấn Cập nhật để thử lại.'})
     if(model?.enrich)model.enrich(next=>{if(valid())render(el,next)}).catch(()=>{if(valid())el.querySelector('.tnote').textContent='Chưa tải đủ lịch sử OQC. Bấm Cập nhật để thử lại.'})
    }).catch(()=>{if(valid())el.querySelector('.plot').textContent='Không tải được biểu đồ.'})
   }
  },{rootMargin:'90px'})
  root.querySelectorAll('article').forEach(el=>observer.observe(el))
 }
 function render(el,model){
  const {type:requestedType='bar',sets=[],values,center,labels,water,stacked,note}=model
  const single=labels?.length===1&&!water&&!stacked
  const type=single&&requestedType==='line'?'bar':requestedType
  const pie=type==='doughnut',plot=el.querySelector('.plot')
  const oldCanvas=plot.querySelector('canvas'),oldChart=oldCanvas&&Chart.getChart(oldCanvas)
  if(oldChart){oldChart.destroy();charts=charts.filter(c=>c!==oldChart)}
  const btn=el.querySelector('button')
  if(!pie&&!water&&!sets.some(s=>s.name!=='Mục tiêu'&&s.values.some(finite))){
   plot.textContent=model.loading?'Đang bổ sung lịch sử OQC…':sets.length?'Chưa có dữ liệu trong kỳ':note
   if(sets.length)el.querySelector('.tnote').textContent=note
   btn.hidden=true;return
  }
  el.querySelector('.tnote').textContent=model.warning??note
  const weekly=labels.every(label=>/^(?:\d{4}-)?W\d{1,2}(?: · \d{2}\/\d{2})?$/.test(label))
  const datasets=pie?[{data:values,backgroundColor:values.length===5?['#337fa5','#83b9aa',red,'#a1aaba',teal]:[blue,green,'#a1aaba',teal],borderWidth:0}]:sets.map(({name,values,color},i)=>({
   label:name,data:values,backgroundColor:color||palette[i],borderColor:color||palette[i],
   borderRadius:3,borderWidth:type==='line'?2:0,maxBarThickness:52,pointRadius:3,
   ...(model.oqc&&i===1?{type:'line',borderWidth:2,borderDash:[7,4],pointRadius:0}: {})
  }))
  function show(container){
   container.innerHTML='<canvas role="img"></canvas>'
   container.firstChild.setAttribute('aria-label',el.querySelector('h2').textContent)
   const ticks={maxTicksLimit:6,callback:v=>model.oqc?number(v)+'%':Math.abs(v)>=1000?number(v/1000)+'k':number(v)}
   return new Chart(container.firstChild,{
    type,data:{labels,datasets},options:{
     animation:false,maintainAspectRatio:false,cutout:pie?'70%':undefined,
     layout:{padding:{top:water||stacked||single?24:6}},
     scales:pie?{}:{x:{stacked,grid:{display:false},ticks:{maxRotation:0,autoSkip:!water&&!weekly,...(weekly?{callback:function(v){
      const [week,start]=this.getLabelForValue(v).split(' · ')
      const code=this.width/labels.length<70?week.replace(/^\d{4}-/,''):week
      return start?[code,start]:code
     }}:water?{callback:function(v){
      const label=this.getLabelForValue(v)
      return this.width/labels.length<50?({'Vendor Support':'Vendor','Unplan Samsung':'Unplan','Điều chỉnh':'Đ.chỉnh','Dùng tồn dương':['Tồn','dương']}[label]||label.split(' ')):label.split(' ')
     }}:{}),font:{size:water?10:12}}},y:{stacked,beginAtZero:type==='bar'||!!model.oqc,ticks,grid:{color:'#edf1f4'},display:!water}},
     plugins:{legend:{display:!water&&!pie,position:'bottom',labels:{usePointStyle:true,pointStyle:'circle',boxWidth:7,boxHeight:7,padding:12}},tooltip:{callbacks:{footer:items=>{if(!stacked)return '';const j=items[0].dataIndex;return 'Tổng '+number(model.totals[j])+' · Ngắn hạn '+(model.shares[j]==null?'—':number(model.shares[j])+'%')},label:ctx=>pie?ctx.label+' · '+money(model.amounts[ctx.dataIndex])+' · '+number(ctx.raw)+'%':water?lossNumber(ctx.raw[1]-ctx.raw[0]):ctx.dataset.label+' · '+number(ctx.raw)+(model.oqc?'%':'')}}}
    },plugins:[{id:'figures',afterDatasetsDraw(chart){
     if(!pie&&!water&&!stacked&&!single)return
     const ctx=chart.ctx
     ctx.save();ctx.textAlign='center';ctx.fillStyle='#18364a'
     const bars=chart.getDatasetMeta(0).data
     if(stacked){
      ctx.font='bold 12px Arial'
      bars.forEach((bar,j)=>{
       const total=model.totals[j]
       if(total==null)return
       const visible=sum(sets.map((s,k)=>chart.isDatasetVisible(k)?s.values[j]:0))
       sets.forEach((s,k)=>{
        const segment=chart.getDatasetMeta(k).data[j]
        if(!chart.isDatasetVisible(k)||segment.width<25||Math.abs(segment.base-segment.y)<18)return
        ctx.fillStyle=k<2?'white':'#142943'
        ctx.fillText(number(s.values[j]),bar.x,(segment.base+segment.y)/2+4,segment.width-3)
       })
       ctx.fillStyle='#18364a'
       ctx.fillText(number(visible),bar.x,chart.scales.y.getPixelForValue(visible)-6,chart.chartArea.width/bars.length-2)
      })
     }else if(single&&!pie&&!water){
      ctx.font='bold 12px Arial'
      if(model.oqc&&chart.isDatasetVisible(1)){
       const y=chart.scales.y.getPixelForValue(datasets[1].data[0])
       ctx.save();ctx.strokeStyle=orange;ctx.lineWidth=2;ctx.setLineDash([7,4])
       ctx.beginPath();ctx.moveTo(chart.chartArea.left,y);ctx.lineTo(chart.chartArea.right,y);ctx.stroke();ctx.restore()
      }
      datasets.forEach((ds,k)=>{if(model.oqc&&k===1)return;const point=chart.getDatasetMeta(k).data[0],v=ds.data[0];if(!finite(v)||!point||!chart.isDatasetVisible(k))return;ctx.fillStyle=ds.backgroundColor;ctx.fillText(number(v)+(model.oqc||requestedType==='line'?'%':''),point.x,Math.min(point.y,point.base??point.y)-8)})
     }else if(pie){
      const {x,y,innerRadius}=bars[0]
      // The detail table provides all values when a slice is too small for a badge.
      const placed=[]
      ctx.font='bold 11px Arial'
      bars.forEach((arc,i)=>{
       if(arc.circumference*arc.outerRadius<17)return
       const point=arc.getCenterPoint(),text=number(model.shares[i])+'%'
       const w=ctx.measureText(text).width+10
       const left=Math.max(1,Math.min(chart.width-w-1,point.x-w/2)),top=point.y-9
       if(placed.some(r=>Math.abs(r.top-top)<21&&left<r.right+3&&left+w>r.left-3))return
       placed.push({left,top,right:left+w})
       ctx.fillStyle='#fff';ctx.beginPath();ctx.roundRect(left,top,w,18,6);ctx.fill()
       ctx.fillStyle='#18364a';ctx.fillText(text,left+w/2,top+13)
      })
      if(model.amounts[3]<0)ctx.fillStyle='#b33232'
      ctx.font='bold 18px Arial';ctx.fillText(center,x,y+6,innerRadius*1.9)
     }else{
      ctx.font='bold 11px Arial'
      bars.forEach((bar,j)=>{
       const [from,to]=sets[0].values[j]
       if(j<bars.length-1){
        const y=chart.scales.y.getPixelForValue(to)
        ctx.save();ctx.setLineDash([3,2]);ctx.strokeStyle='#85949c'
        ctx.beginPath();ctx.moveTo(bar.x+bar.width/2,y);ctx.lineTo(bars[j+1].x-bars[j+1].width/2,y);ctx.stroke();ctx.restore()
       }
       ctx.fillText((j>0&&j<bars.length-1&&to-from>=.5?'+':'')+lossNumber(to-from),bar.x,Math.min(bar.base,bar.y)-6,chart.width/bars.length-2)
      })
     }
     ctx.restore()
    }}]
   })
  }
  btn.hidden=false
  charts.push(show(plot))
  btn.disabled=false
  btn.onclick=()=>{
   const dialog=$('pop')
   const rows=labels.map((name,j)=>[name,...(pie?[fmt(model.amounts[j]),number(model.shares[j])+'%']:sets.map(s=>{
    const x=s.values[j];return water?lossNumber(x[1]-x[0]):number(x)
   }))])
   if(stacked)rows.forEach((row,j)=>row.push(number(model.totals[j]),number(model.shares[j]),model.asOf[j]))
   dialog.innerHTML='<div class="row"><b>'+el.querySelector('h2').textContent+'</b><button onclick="this.closest(\'dialog\').close()">Đóng</button></div><p>'+note+'</p><div class="plot"></div>'+table(pie?'Khoản mục|VND|% doanh thu':water?'Khoản mục|Giá trị':'Kỳ|'+sets.map(s=>s.name).join('|')+(stacked?'|Tổng|Ngắn hạn (%)|Ngày chốt':''),rows)
   dialog.showModal()
   const chart=show(dialog.querySelector('.plot'))
   dialog.addEventListener('close',()=>chart.destroy(),{once:true})
  }
 }
 return {stop,mount,loadLibrary,staffGroup,staffLabels,staffColors,details:false,more(i){
  this.details=true;mode=i
  if(i)sample=false
  draw()
 },back(){this.details=false;mode=periodIndex===4?5:0;draw()}}
})()
if('serviceWorker' in navigator){
 window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>console.warn('Không đăng ký được service worker.')))
}
