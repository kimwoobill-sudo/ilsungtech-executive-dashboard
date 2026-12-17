import {createClient} from '@supabase/supabase-js'
const el=x=>document.getElementById(x),status=el('status'),out=el('results'),date=el('date')
const iso=t=>new Date(t).toISOString().slice(0,10)
const today=()=>iso(Date.now()+7*3600000)
const previous=d=>iso(Date.parse(d)-86400000)
const vn=d=>d.split('-').reverse().join('/')
const productionDay=()=>iso(Date.now()-3600000)
const liveShift=()=>new Date(Date.now()-3600000).getUTCHours()<12?'Day':'Night'
date.max=today()
date.value=productionDay()
let stMode='Auto',revenuePeriod='day'
const num=v=>Number.isFinite(v)&&v?v.toLocaleString('vi-VN',{maximumFractionDigits:1}):'–'
const pct=v=>v?num(v)+'%':'–'
const diff=(a,b)=>b>0&&a!=null?(a/b-1)*100:null
const change=v=>v==null?'Chưa có cơ sở so sánh':Math.abs(v)<.05?'Không đổi':(v>0?'▲ ':'▼ ')+pct(Math.abs(v))
function add(root,tag,text,css=''){let n=document.createElement(tag);n.className=css;n.textContent=text;root.append(n);return n}
el('collapse').onclick=()=>document.body.classList.toggle('compact')
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelector('.focus')?.classList.remove('focus')})
function panel(root,title,id){
 const box=add(root,'article',''),head=add(box,'div','','heading')
 box.id=id;add(head,'h2',title)
 let full=add(head,'button','⛶')
 full.title=full.ariaLabel='Bật hoặc thoát toàn màn hình'
 full.onclick=async()=>{
 if(document.fullscreenElement)return document.exitFullscreen()
 if(box.classList.contains('focus'))return box.classList.remove('focus')
 try{await box.requestFullscreen()}catch{box.classList.add('focus')}
 }
 return box
}
const rank=h=>(parseInt(h)+16)%24
function plot(box,labels,series,unit=''){
 if(!labels.length)return add(box,'small','Chưa có dữ liệu')
 let scroll=add(box,'div','','scroll'),w=Math.max(900,labels.length*79),max=Math.max(unit?100:1,...series.flat().filter(Number.isFinite)),x=i=>labels.length===1?w/2:58+i*(w-106)/(labels.length-1),y=v=>258-210*v/max
 let svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 svg.setAttribute('viewBox','0 0 '+w+' 312');svg.style.minWidth=w+'px';svg.classList.add('plot');scroll.append(svg)
 function draw(tag,props,txt=''){let n=document.createElementNS(svg.namespaceURI,tag);for(let k in props)n.setAttribute(k,props[k]);n.textContent=txt;svg.append(n);return n}
 const label=(i,h,t,color='#546c88')=>draw('text',{x:x(i),y:h,'text-anchor':'middle','font-size':13,'font-weight':600,fill:color,stroke:'white','stroke-width':3,'paint-order':'stroke'},t)
 for(let i=0;i<=4;i++)draw('path',{d:'M25 '+y(max*i/4)+' H'+(w-20),stroke:'#dde7f2','stroke-dasharray':'5 4'})
 if(unit)draw('path',{d:'M25 '+y(95)+' H'+(w-20),stroke:'#e48228','stroke-width':2,'stroke-dasharray':'6 4'})
 labels.forEach((l,i)=>label(i,302,l))
 series.forEach((s,j)=>{
 let color=['#164eaa','#008561'][j],points=[]
 s.forEach((v,i)=>{if(v!=null)points.push(x(i)+','+y(v))})
 draw('polyline',{points:points.join(' '),fill:'none',stroke:color,'stroke-width':3.5,'stroke-linejoin':'round','stroke-dasharray':j?'7 4':'none'})
 })
 series.forEach((s,j)=>s.forEach((v,i)=>{
 if(v==null)return
 let other=series[1-j]?.[i],above=other==null||v>other||v===other&&!j,color=['#164eaa','#008561'][j]
 draw('circle',{cx:x(i),cy:y(v),r:5,fill:color,stroke:'white','stroke-width':2})
 label(i,y(v)+(above?-12:21),v?num(v)+unit:'–',color)
 if(!j&&diff(v,other)<=-9.999)label(i,y(v)-10,'⚠','#c93928').classList.add('warn')
 }))
}
function bars(box,a,b,field,compare,aligned=false,unit="EA"){
 const group=data=>{let g=new Map();for(let r of data){let k=r[field]||'Khác';g.set(k,(g.get(k)||0)+r.output)}return g}
 let A=group(a),B=group(b),names=[...new Set([...A.keys(),...B.keys()])].sort((i,j)=>(A.get(j)||0)-(A.get(i)||0)),max=Math.max(1,...A.values(),...B.values())
 for(let name of names){
 let v=A.get(name)||0,p=B.get(name)||0,d=diff(v,p),line=add(box,'div','','pair')
 add(line,'b',name);add(line,'span',num(v)+(compare?' / '+num(p):'')+' '+unit)
 if(compare){let t=add(line,'b',p?change(d):v?'Mới':'–',d<0?'down':'up');if(unit==="EA"&&d<=-9.999&&(aligned||date.value<productionDay()))add(t,'span',' ⚠','warn')}
 for(let n of (compare?[v,p]:[v]).entries()){let bar=add(add(box,'div','',n[0]?'track prev':'track'),'i','');bar.style.width=100*n[1]/max+'%'}
 }
 if(!names.length)add(box,'small','Chưa có dữ liệu')
}
let showPage=()=>{}
function navigate(){
 const hash=location.hash
 const tab=hash==='#overview'?'overview':hash==='#action'?'action':'production'
 document.body.dataset.view=tab
 document.querySelector('h1').textContent={overview:'Tổng quan điều hành',action:'Factory Action Center',production:'Tiến độ sản xuất'}[tab]
 document.querySelector('header small').textContent='IL-SUNG TECH  /  EXECUTIVE DASHBOARD'
 for(const a of document.querySelectorAll('nav>a'))a.classList.toggle('active',a.hash===(tab==='production'?'#top':hash))
 showPage(tab)
 if(tab!=='production')window.scrollTo(0,0)
}
window.addEventListener('hashchange',navigate)
navigate()
function render(data,old,current,read,valid){
 const {kpi:k,rows,hours,date:d}=data,p=old?.kpi,prev=previous(d)
 status.textContent='NextERP · '+vn(d)+(k?' · Cập nhật '+String(k.last_update).split('.')[0]:' · Chưa có dữ liệu')
 const cards=add(out,'div','','cards')
 function card(title,value,note){
 let c=add(cards,'article','');add(c,'b',title);add(c,'strong',value);add(c,'small',note);return c
 }
 const sorted=h=>[...h].sort((a,b)=>rank(a.label)-rank(b.label))
 const cum=h=>{let sum=0;return new Map(sorted(h).map(r=>[r.label,sum+=r.output]))}
 let A=cum(hours),B=cum(old?.hours||[]),labels=[...A.keys()]
 const slot=k&&p?labels.filter(i=>B.has(i)).pop():null
 const last=labels.at(-1),match=slot&&slot===last&&k.output===A.get(slot)
 const delta=slot?A.get(slot)-B.get(slot):null
 card(d===today()?'Hôm nay · EA':'Sản lượng · EA',num(k?.output),match?'Cùng mốc '+slot+' ngày trước · '+num(B.get(slot))+' EA':vn(d)+(last?' · Đến '+last:''))
 const st=card('Hiệu suất ST','–','')
 const mode=add(st,'select','')
 mode.ariaLabel='Chế độ riêng cho hiệu suất ST'
 for(const [v,title] of [['Auto','Tự động'],['Day','Day'],['Night','Night'],['All','Final']])mode.add(new Option(title,v))
 mode.value=stMode
 let serial=0
 async function refreshST(){
 const ticket=++serial
 stMode=mode.value
 const shift=stMode==='Auto'?(d===productionDay()?liveShift():'All'):stMode
 const value=st.querySelector('strong'),note=st.querySelector('small')
 value.textContent='–'
 if(shift==='All'){
 value.textContent=pct(k?.eff_st)
 note.textContent='Final · Cả ngày'+(d>=productionDay()?' · Chưa chốt':'')
 return
 }
 note.textContent=shift+' · Đang đọc NextERP…'
 try{
 const r=await read(d,true,{shift})
 if(!valid()||ticket!==serial)return
 if(r.shift!==shift){note.textContent='Cần cập nhật API để xem ST theo ca';return}
 value.textContent=pct(r.kpi?.eff_st)
 note.textContent=shift+' · '+(r.team==='All'?'Tất cả tổ':r.team||'Tự chọn')+' · '+(r.kpi?num(r.kpi.output)+' EA':'Chưa có dữ liệu')
 }catch{if(ticket===serial)note.textContent='Không đọc được ST '+shift+'. Kiểm tra API.'}
 }
 mode.onchange=refreshST
 refreshST()
 if(d===today())card('Chênh lệch · EA',delta==null?'–':(delta>0?'+':'')+num(delta),slot?'Mốc '+slot+' · '+change(diff(A.get(slot),B.get(slot))):'Chưa có mốc giờ chung')
 else card('Hôm nay · EA',num(current?.kpi?.output),vn(today()))
 const total=card('Lũy kế tháng · EA','–','Từ 01/'+vn(d).slice(3)+' đến '+vn(d))
 const overview=add(out,'div','','overview')
 const action=add(out,'div','','action')
 const alerts=panel(action,'Cảnh báo sản xuất','alerts')
 add(alerts,'small','ST dưới 95% · Sản lượng giảm từ 10% · Tối đa 3 mục mỗi nhóm')
 const alertsGrid=add(alerts,'div','','alertGrid')
 function alertGroup(title,pic){
 const c=add(alertsGrid,'section','')
 add(c,'h3',title);add(c,'small','PIC · '+pic)
 const body=add(c,'div','')
 return (items,msg)=>{
 body.replaceChildren()
 if(!items.length)add(body,'p',msg||'Không vượt ngưỡng')
 for(let [name,info] of items.slice(0,3)){
 const item=add(body,'div','','issue')
 add(item,'b',name);add(item,'div',info,'down')
 }
 }
 }
 const hourly=alertGroup('Sản lượng theo giờ','Sản xuất')
 const modelAlert=alertGroup('Model hụt sản lượng','Kế hoạch')
 const lineAlert=alertGroup('Line hụt sản lượng','Sản xuất')
 const lowST=alertGroup('Hiệu suất line','Sản xuất / LOB')
 const lowModel=alertGroup('Hiệu suất model','Kỹ thuật')
 const pricing=alertGroup('Đơn giá GMES','Kinh doanh')
 const hourlyDiff=labels.filter(h=>diff(A.get(h),B.get(h))<=-9.999).sort((i,j)=>(B.get(j)-A.get(j))-(B.get(i)-A.get(i)))
 hourly(hourlyDiff.map(h=>[h+' · Lũy kế','−'+num(B.get(h)-A.get(h))+' EA · '+change(diff(A.get(h),B.get(h)))]),slot?'':'Thiếu mốc so sánh')
 const pending=data.version!==2?'Cần cập nhật API':slot?'Đang đối chiếu…':'Thiếu mốc so sánh'
 modelAlert([],pending);lineAlert([],pending)
 add(alerts,'p','Chưa kết nối OQC, nhân lực và Pending Loss.','key')
 let checked=false
 async function checkST(){
 if(checked)return
 if(data.version!==2){lowST([],'Cần cập nhật API');lowModel([],'Cần cập nhật API');return}
 checked=true
 const shift=d===productionDay()?liveShift():'All'
 for(const [field,display] of [['line',lowST],['model',lowModel]]){
 let issues=[],missing=0
 const names=[...new Set(rows.map(r=>r[field]).filter(Boolean))]
 for(const name of names){
 if(!valid())return
 display([],'Đang kiểm tra '+name)
 const r=await read(d,true,{shift,[field]:name}).catch(()=>null)
 if(!r||r.shift!==shift||r.kpi?.eff_st==null){missing++;continue}
 if(r.kpi.eff_st<95)issues.push([name,r.kpi.eff_st])
 }
 display(issues.sort((a,b)=>a[1]-b[1]).map(([n,v])=>[n,(shift==='All'?'Final':shift)+' · '+num(v)+'%']),!names.length?'Chưa có dữ liệu':missing?'Thiếu ST cho '+missing+' mục':'')
 }
 }
 const rev=panel(overview,'Doanh thu sản xuất · GMES','revenue')
 const revMode=add(rev,'select','')
 revMode.ariaLabel='Kỳ doanh thu'
 revMode.add(new Option('Ngày chọn','day'));revMode.add(new Option('Lũy kế tháng','month'))
 revMode.value=revenuePeriod
 const revenueBody=add(rev,'div','')
 let request=0,loaded=false
 async function revenue(){
 const id=++request,period=revMode.value
 const lastMonth=new Date(Date.UTC(+d.slice(0,4),+d.slice(5,7)-1,0))
 lastMonth.setUTCDate(Math.min(+d.slice(-2),lastMonth.getUTCDate()))
 const before=period==='day'?prev:iso(lastMonth)
 revenueBody.textContent='Đang tải doanh thu…'
 pricing([],'Đang kiểm tra giá…')
 if(!data.revenueAvailable){revenueBody.textContent='Cần cập nhật hàm production trên Supabase để đọc doanh thu.';pricing([],'Chưa kết nối');return}
 try{
 const get=async day=>(await read(day,true,{report:'revenue',period})).revenue
 const a=await get(d),b=await get(before).catch(()=>null)
 if(!valid()||id!==request)return
 revenueBody.replaceChildren()
 const dates=add(revenueBody,'div','','key')
 const label=x=>period==='month'?'01 → '+vn(x):vn(x)
 add(dates,'b','● '+label(d));if(b)add(dates,'b','● '+label(before))
 add(dates,'span','Đơn vị triệu VND · Theo sản lượng đã ghi nhận')
 let metrics=add(revenueBody,'div','','revMetrics')
 for(const [name,v] of [['Doanh thu',num(a.amount/1e6)],['So với kỳ trước',b?change(diff(a.amount,b.amount)):'Thiếu dữ liệu'],['VND / EA',a.missing?'Thiếu giá':num(a.price)],['Sản lượng tính giá · EA',num(a.qty-a.missing)]]){
 const el=add(metrics,'div','');add(el,'small',name);add(el,'strong',v)
 }
 if(a.missing||b?.missing)add(revenueBody,'p','Doanh thu chưa đủ giá · Kỳ chọn '+num(a.missing)+' EA · Kỳ trước '+num(b?.missing)+' EA','down')
 if(period==='month'&&a.daily.length)plot(revenueBody,a.daily.map(r=>vn(r.date).slice(0,5)),[a.daily.map(r=>r.amount/1e6)])
 add(revenueBody,'h3','Doanh thu theo model')
 bars(revenueBody,a.models,b?.models||[],'model',!!b,false,'tr VND')
 const issue=a.missing?[[label(d),num(a.missing)+' EA chưa có giá']]:[]
 pricing(issue,a.qty?'Đủ giá kỳ chọn':'Chưa có sản lượng')
 }catch{if(id===request){revenueBody.textContent='Không đọc được báo cáo doanh thu GMES. Kiểm tra quyền NextERP.';pricing([],'Chưa kiểm tra được')}}
 }
 revMode.onchange=()=>{revenuePeriod=revMode.value;revenue()}
 const pulse=panel(overview,'Biến động sản lượng · Cùng mốc giờ','pulse')
 add(pulse,'p','So với ngày trước · EA lũy kế · Xanh tăng, đỏ giảm','key')
 const common=labels.filter(i=>B.has(i))
 if(!common.length)add(pulse,'small','Chưa có mốc chung')
 const maxGap=Math.max(1,...common.map(i=>Math.abs(A.get(i)-B.get(i))))
 for(const h of common){
 const v=A.get(h)-B.get(h),r=add(pulse,'div','','variance')
 add(r,'b',h);const t=add(r,'div',''),bar=add(t,'i','')
 bar.style.width=50*Math.abs(v)/maxGap+'%'
 bar.style[v<0?'right':'left']='50%'
 bar.style.background=v<0?'#d34550':'#05966b'
 add(r,'b',(v>0?'+':'')+num(v)+' · '+change(diff(A.get(h),B.get(h))),v<0?'down':'up')
 }
 add(overview,'small','Chi phí, lợi nhuận, giờ OT và hiệu suất MH đang chờ nguồn chi phí lương và ST chuẩn.')
 const m=panel(out,'Sản lượng lũy kế theo giờ · EA','hour')
 function key(box){
 let key=add(box,'div','','key');add(key,'b','● '+vn(d));if(p)add(key,'b','● '+vn(prev));else add(key,'span',old?'Ngày trước chưa có dữ liệu':'Không tải được ngày trước')
 return key
 }
 add(key(m),'span','Ca 08h → 07h · ⚠ Giảm từ 10% so với ngày trước')
 plot(m,labels,[labels.map(i=>A.get(i)),labels.map(i=>B.get(i))])

 if(slot)add(m,'b','Đến '+slot+'  ·  '+num(A.get(slot))+' / '+num(B.get(slot))+' EA  ·  '+change(diff(A.get(slot),B.get(slot))))
 if(data.version===2){
 const filter=add(m,'div','','key'),fields={}
 for(let field of ['model','line']){
 let sel=fields[field]=add(filter,'select','');sel.ariaLabel='Theo giờ · '+field
 sel.add(new Option('Tất cả '+field,''))
 for(let value of new Set([...rows,...(old?.rows||[])].map(r=>r[field]).filter(Boolean)))sel.add(new Option(value,value))
 }
 const run=add(filter,'button','So sánh chi tiết'),area=add(m,'div','')
 run.onclick=async()=>{
 run.disabled=true;area.textContent='Đang đọc NextERP…'
 try{
 const f={line:fields.line.value,model:fields.model.value}
 const [a,b]=await Promise.all([read(d,true,f),read(prev,true,f)])
 if(!valid())return
 area.replaceChildren()
 if(!a.kpi){add(area,'b','Chưa có dữ liệu cho bộ lọc này');return}
 add(area,'b',[f.model,f.line].filter(Boolean).join(' · ')+'  |  ST Final '+pct(a.kpi.eff_st)+' / '+pct(b.kpi?.eff_st)+'  |  Mục tiêu '+num(a.kpi.target)+' EA')
 let aa=cum(a.hours),bb=cum(b.hours),ls=[...aa.keys()]
 plot(area,ls,[ls.map(i=>aa.get(i)),ls.map(i=>bb.get(i))])
 }catch{area.textContent='Không tải được chi tiết.'}finally{run.disabled=false}
 }
 }
 let detail=add(m,'details','');add(detail,'summary','Sản lượng từng giờ');bars(detail,hours,(old?.hours||[]).filter(r=>A.has(r.label)),'label',!!p)
 if(data.forecastAvailable){
 const fc=panel(out,'Sales Forecast · EA','forecast')
 const info=add(fc,'div','Đang tải dự báo…','key')
 read(d,true,{report:'forecast'}).then(({forecast:f})=>{
 if(!valid())return
 if(!f){info.textContent='Không tìm thấy tuần dự báo cho ngày đã chọn';return}
 const day=f.days.find(x=>x.day===d)
 info.textContent=(f.draft?'Bản nháp':'Đã xác nhận')+' · '+vn(d)+' dự báo '+(day.qty==null?'chưa có số liệu':num(day.qty)+' EA')+' · Tổng tuần '+num(f.total)+' EA'
 const strip=add(fc,'div','','weekstrip'),max=Math.max(1,...f.days.map(x=>x.qty||0))
 for(const x of f.days){
 const cell=add(strip,'div','',x.day===d?'chosen':'')
 add(cell,'small',vn(x.day).slice(0,5));add(cell,'b',x.qty==null?'N/A':num(x.qty))
 add(add(cell,'div','','track'),'i','').style.width=100*(x.qty||0)/max+'%'
 }
 }).catch(e=>{info.textContent=e.status===409?'Có nhiều tuần dự báo trùng ngày':'Không tải được Sales Forecast. Kiểm tra quyền đọc báo cáo.'})
 }
 const controls=add(out,'div','','tools')
 const pick=add(controls,'select','')
 pick.ariaLabel='Mốc so sánh model và line'
 for(const h of labels.filter(i=>B.has(i)))pick.add(new Option('Lũy kế đến '+h,h))
 pick.value=slot||''
 const compare=add(controls,'button','So sánh cùng giờ')
 compare.disabled=pick.disabled=!slot||data.version!==2
 const summary=add(controls,'small',!slot?'Không có mốc giờ chung':data.version!==2?'Cần cập nhật API để lọc theo giờ':'Chọn mốc để đối chiếu hai ngày')
 const grid=add(out,'div','','panels'),panels=[]
 for(let [field,title] of [['model','model'],['line','line']]){
 const box=panel(grid,'Sản lượng theo '+title,field+'s')
 const note=add(key(box),'span','')
 const body=add(box,'div','')
 panels.push({field,note,body})
 }
 function totals(){
 for(const {field,note,body} of panels){
 body.replaceChildren()
 const partial=d>=productionDay()
 note.textContent=partial?'Ngày chọn · Chưa chốt ca':'Tổng ngày'
 bars(body,rows,partial?[]:old?.rows||[],field,!partial&&!!p&&!!k)
 }
 }
 totals()
 const memo=new Map()
 async function sync(){
 const h=pick.value
 if(!h||compare.disabled)return
 compare.disabled=pick.disabled=true
 const cutoff=rank(h)
 const values=[]
 try{
 for(const {field} of panels){
 const result=[]
 for(const day of [data,old]){
 const names=[...new Set(day.rows.map(r=>r[field]))]
 const items=[],done=day.hours.every(x=>rank(x.label)<=cutoff)
 const sum=arr=>arr.reduce((n,r)=>n+r.output,0)
 for(const name of names){
 if(!valid())return
 if(!name||name==='All')throw Error()
 let qty
 if(done)qty=sum(day.rows.filter(r=>r[field]===name))
 else{
 const key=JSON.stringify([day.date,field,name])
 summary.textContent='Đang đối chiếu '+name+' · '+h
 if(!memo.has(key)){
 const filtered=await read(day.date,true,{[field]:name})
 if(filtered.rows.some(r=>r[field]!==name)||sum(filtered.hours)!==sum(day.rows.filter(r=>r[field]===name)))throw Error()
 memo.set(key,filtered.hours)
 }
 qty=sum(memo.get(key).filter(x=>rank(x.label)<=cutoff))
 }
 if(qty)items.push({[field]:name,output:qty})
 }
 if(sum(items)!==sum(day.hours.filter(x=>rank(x.label)<=cutoff)))throw Error()
 result.push(items)
 }
 values.push(result)
 }
 if(!valid())return
 const gaps=[]
 panels.forEach(({field,note,body},i)=>{
 const [a,b]=values[i]
 note.textContent='Cùng mốc '+h+' · ⚠ Giảm từ 10%'
 body.replaceChildren()
 bars(body,a,b,field,true,true)
 const losses=b.map(x=>[x[field],x.output-(a.find(y=>y[field]===x[field])?.output||0),x.output]).filter(x=>x[1]>=x[2]*.1).sort((x,y)=>y[1]-x[1])
 ;(field==='model'?modelAlert:lineAlert)(losses.map(([name,lost,base])=>[name,h+' · −'+num(lost)+' EA · '+pct(lost*100/base)]))
 if(field==='model')for(const x of b){
 const v=a.find(y=>y.model===x.model)?.output||0
 if(v<=x.output*.9)gaps.push({name:x.model,lost:x.output-v})
 }
 })
 summary.textContent='Đến '+h+' · '+(gaps.length?'Model hụt nhiều nhất · '+gaps.sort((a,b)=>b.lost-a.lost).slice(0,3).map(x=>x.name+' −'+num(x.lost)+' EA').join(' · '):'Không có model giảm từ 10%')
 }catch{modelAlert([],"Chưa khớp dữ liệu");lineAlert([],"Chưa khớp dữ liệu");totals();memo.clear();summary.textContent='Dữ liệu chưa khớp hoặc tải chưa đủ. Nhấn Cập nhật để thử lại.'}
 finally{compare.disabled=pick.disabled=false}
 }
 compare.onclick=()=>{synced=true;sync()}
 pick.onchange=()=>{synced=false;totals();summary.textContent='Nhấn So sánh cùng giờ để xem mốc '+pick.value}
 let synced=false
 showPage=tab=>{
 if(!valid())return
 if(tab!=='production'&&!loaded){loaded=true;revenue()}
 if(tab==='action'){
 checkST()
 if(!synced&&!compare.disabled){synced=true;sync()}
 }
 }
 if(d===productionDay()&&!compare.disabled){synced=true;sync()}
 showPage(document.body.dataset.view)
 let mix=panel(grid,'Cơ cấu sản lượng · EA','mix'),groups=[0,0,0]
 for(let r of rows)groups[/block\s*3/i.test(r.model)?0:/smart/i.test(r.model)?1:2]+=r.output
 let sum=groups.reduce((a,b)=>a+b,0),colors=['#164eaa','#13a477','#aab9cb'],offset=0
 if(sum){
 const ring=add(mix,'div','','ring')
 ring.style.background='conic-gradient('+groups.map((v,i)=>colors[i]+' '+offset+'% '+(offset+=100*v/sum)+'%').join(',')+')'
 add(ring,'b',num(sum)+' EA')
 ;['Block 3','Smart','Khác / chưa rõ'].forEach((n,i)=>{let r=add(mix,'div','','pair');add(r,'b','● '+n).style.color=i===2?'#64758d':colors[i];add(r,'span',num(groups[i])+' EA · '+pct(groups[i]*100/sum))})
 }
 add(mix,'small','Phân nhóm theo tên model do NextERP trả về.')
 let pairs=panel(grid,'Chi tiết line và model','pairs')
 let select=add(pairs,'select','');select.ariaLabel='Lọc line';select.add(new Option('Tất cả line',''))
 for(let l of new Set(rows.map(r=>r.line)))select.add(new Option(l,l))
 let target=add(pairs,'div','');target.style='max-height:335px;overflow:auto'
 select.onchange=()=>{target.replaceChildren();bars(target,rows.filter(r=>!select.value||r.line===select.value).map(r=>({...r,name:r.line+' · '+r.model})),[],'name',false)}
 select.onchange()
 let month=panel(out,'Sản lượng và hiệu suất ST · '+vn(d).slice(3),'month'),msg=add(month,'p','Đang tổng hợp…')
 let days=[data],cursor=d,failed=false
 async function collect(){
 while(cursor.slice(-2)!=='01'&&valid()){
 cursor=previous(cursor)
 let r=cursor===prev?old:await read(cursor).catch(()=>null)
 if(!valid())return
 if(!r){failed=true;break}
 days.unshift(r)
 msg.textContent='Đang tổng hợp · '+days.length+' / '+Number(d.slice(-2))+' ngày'
 }
 if(!valid())return
 if(failed){msg.textContent='Chưa tải đủ dữ liệu tháng. Nhấn Cập nhật để thử lại.';return}
 let active=days.filter(r=>r.kpi),acc=0,values=active.map(r=>acc+=r.kpi.output)
 total.querySelector('strong').textContent=num(acc)
 msg.textContent=active.length+' ngày có dữ liệu · Bỏ qua ngày trống'
 let dates=active.map(r=>vn(r.date).slice(0,5))
 add(month,'b','Sản lượng lũy kế · EA');plot(month,dates,[values])
 add(month,'b','ST Final · Ngày đã kết thúc · Chuẩn 95%');const closed=active.filter(r=>r.date<productionDay())
 plot(month,closed.map(r=>vn(r.date).slice(0,5)),[closed.map(r=>r.kpi.eff_st)],'%')
 if(data.version===2){
 let rankBox=panel(out,'ST Final theo model · Lũy kế tháng, gồm cả ngày đang chọn','st')
 let btn=add(rankBox,'button','Tải xếp hạng ST'),list=add(rankBox,'div','')
 let models=[...new Set(active.flatMap(day=>day.rows.map(r=>r.model)).filter(Boolean))]
 btn.onclick=async()=>{
 btn.disabled=true
 let results=[]
 for(let model of models){
 if(!valid())return
 btn.textContent='Đang tải '+(results.length+1)+' / '+models.length
 let r=await read(d,true,{model,period:'month'}).catch(()=>null)
 results.push({model,v:r?.kpi?.eff_st,err:!r})
 }
 list.replaceChildren()
 let max=Math.max(100,...results.map(r=>r.v||0))
 for(let {model,v,err} of results.sort((a,b)=>(b.v??-1)-(a.v??-1))){
 let row=add(list,'div','','pair');add(row,'b',model);add(row,'b',err?'Lỗi tải':pct(v))
 let bar=add(add(list,'div','','track'),'i','')
 bar.style.width=(v||0)*100/max+'%';bar.style.background=v>=95?'#008561':'#df7928'
 }
 btn.textContent='Cập nhật ST · Chuẩn 95%';btn.disabled=false
 }
 }
 }
 collect()
}
async function main(){
 let {url,publishableKey}=await (await fetch('./config.json',{cache:'no-store'})).json()
 if(!url||!publishableKey){status.textContent='Đang thiết lập kết nối. Dữ liệu nội bộ chưa được mở.';return}
 const client=createClient(url,publishableKey,{auth:{detectSessionInUrl:false,flowType:'pkce',storage:sessionStorage,storageKey:'ils-executive'}})
 const query=new URLSearchParams(location.search),hash=new URLSearchParams(location.hash.slice(1))
 const code=query.get('code'), failure=query.get('error')||hash.get('error')
 let notice=sessionStorage.getItem('ils-pending')?'Chưa nhận được xác nhận từ Google. Hãy thử lại trong cùng tab.':''
 sessionStorage.removeItem('ils-pending')
 if(code||failure||hash.has('access_token')){
 history.replaceState(null,'',location.pathname)
 if(failure)notice=failure==='access_denied'?'Google chưa cấp quyền hoặc bạn đã hủy đăng nhập.':'Supabase không hoàn tất xác thực Google. Kiểm tra nhật ký Auth.'
 else if(!code||!sessionStorage.getItem('ils-executive-code-verifier')&&!query.has('sb_flow_id'))notice='Thiếu mã xác minh. Hãy đăng nhập lại trong cùng tab.'
 else {
 status.textContent='Đang xác nhận phiên Google…'
 try{
 const {error}=await client.auth.exchangeCodeForSession(code,{flowId:query.get('sb_flow_id')||undefined})
 notice=error?'Không tạo được phiên đăng nhập. Hãy thử lại trong cùng tab.':''
 }catch{notice='Không kết nối được Supabase khi xác nhận đăng nhập.'}
 }
 }
 let seq=0,cache=new Map(),controller
 async function load(){
 let id=++seq
 controller?.abort()
 controller=new AbortController()
 const signal=controller.signal
 date.max=today()
 showPage=()=>{};el('links').hidden=true
 out.replaceChildren();status.textContent='Đang đọc ERPNext…'
 try{
 const {data:{session}}=await client.auth.getSession()
 if(id!==seq)return
 el('login').hidden=!!session;el('logout').hidden=!session;el('filters').hidden=!session
 if(!session){
 el('login').disabled=true
 status.textContent='Đang kiểm tra đăng nhập Google…'
 const settings=await fetch(url+'/auth/v1/settings',{headers:{apikey:publishableKey},cache:'no-store',signal:AbortSignal.timeout(10000)})
 if(!settings.ok)throw Error()
 const enabled=(await settings.json()).external?.google===true
 if(id!==seq)return
 if(!enabled){status.textContent='Đang thiết lập đăng nhập Google. Dữ liệu nội bộ chưa được mở.';return}
 el('login').disabled=false
 status.textContent=notice||'Dành cho tài khoản Google đã được phê duyệt';return}
 status.textContent='Đã đăng nhập · Đang kiểm tra quyền xem báo cáo…'
 const d=date.value
 if(!d||d>today()||!date.validity.valid){status.textContent='Chọn ngày hợp lệ đến hôm nay';return}
 const valid=()=>id===seq&&date.value===d
 async function read(day,force=false,filter=null){
 const cached=cache.get(day)
 if(!force&&cached&&Date.now()-cached.time<600000)return cached.value
 const res=await fetch(url+'/functions/v1/production?date='+encodeURIComponent(day)+(filter?'&'+new URLSearchParams(filter):''),{headers:{apikey:publishableKey,Authorization:'Bearer '+session.access_token},cache:'no-store',signal:AbortSignal.any([signal,AbortSignal.timeout(32000)])})
 if(!res.ok)throw Object.assign(Error(),{status:res.status})
 const value=await res.json()
 if(filter?.report==='revenue'){if(value.date!==day||!value.revenue)throw Error();return value}
 if(filter?.report==='forecast'){
 if(value.date!==day||!('forecast' in value))throw Error()
 return value
 }
 if(filter&&!filter.shift&&value.version!==2||value.date!==day||!Array.isArray(value.hours)||!Array.isArray(value.rows))throw Error()
 if(valid()&&!filter)cache.set(day,{time:Date.now(),value})
 return value
 }
 const data=await read(d,true)
 if(!valid())return
 const [old,current]=await Promise.all([read(previous(d),true).catch(()=>null),d===today()?data:read(today(),true).catch(()=>null)])
 if(!valid())return
 el('links').hidden=false
 render(data,old,current,read,valid)
 }catch(e){if(id===seq){out.replaceChildren();cache.clear();status.textContent=({401:'Phiên đăng nhập đã hết hạn',403:'Tài khoản chưa được cấp quyền',404:'Đã đăng nhập · API sản xuất chưa sẵn sàng',502:'NextERP chưa trả về báo cáo hợp lệ. Kiểm tra quyền đọc và khóa ERP.',503:'Chưa cấu hình đủ khóa ERP'})[e.status]||'Không tải được báo cáo. Vui lòng thử lại.'}}

 }
 el('login').onclick=async()=>{
 el('login').disabled=true
 status.textContent='Đang chuyển sang Google…'
 try{
 sessionStorage.setItem('ils-pending','1')
 const {error}=await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:new URL('./',location.href).href,queryParams:{prompt:'select_account'}}})
 if(error)throw error
 }catch{el('login').disabled=false;status.textContent='Không mở được Google. Hãy kiểm tra quyền lưu dữ liệu của trình duyệt.'}
 }
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
 el('logout').onclick=async()=>{seq++;controller?.abort();cache.clear();out.replaceChildren();await client.auth.signOut({scope:'local'});location.reload()}
 el('today').onclick=()=>{date.value=today();load()}
 date.onchange=load
 el('refresh').onclick=()=>{cache.clear();load()}
 await load();setInterval(()=>{if(date.max!==today())date.max=today();if(!document.hidden&&!document.fullscreenElement&&!document.querySelector('.focus,details[open],#st button:disabled')&&[today(),productionDay()].includes(date.value))load()},300000)
}
main().catch(()=>status.textContent='Cần kiểm tra cấu hình đăng nhập.')
