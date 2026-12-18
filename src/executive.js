
const $=id=>document.getElementById(id),names=['Tổng quan','Revenue Simulation','Sản xuất','Chất lượng','Pending Loss','Nhân lực','Quản trị','ST model','Factory Action Center'],colors=['#123778','#5cbc80','#699aca','#16804e'],paths=['M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z','M3 20h18M6 16V9m6 7V3m6 13v-5','M3 21V4h4v9l7-5v5l7-5v13z','M12 2l9 4v6q0 6-9 10-9-4-9-10V6z M8 11l3 3 5-5','M15 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M3 21q0-6 8-6t8 6M17 4q6 4 0 8M19 15l3 5','M4 16L17 3l4 4L8 20l-5 1z M14 6l4 4'],icon=i=>'<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[i]+'"/></svg>',fmt=n=>Math.round(n).toLocaleString('vi-VN'),dec=n=>n.toLocaleString('vi-VN',{maximumFractionDigits:2}),sum=a=>a.reduce((s,v)=>s+v,0),each=(a,f)=>a.map(f).join(''),seq=n=>Array.from({length:n},(_,i)=>i),title=t=>'<h2>'+t+'</h2>',table=(h,r)=>'<div class=scroll><table><tr>'+each(h.split('|'),v=>'<th>'+v+'</th>')+'</tr>'+each(r,row=>'<tr>'+each(row,v=>'<td>'+v+'</td>')+'</tr>')+'</table></div>',box=(t,s)=>'<article>'+title(t)+s+'</article>',dot=i=>'<i style="background:'+colors[i]+'"></i>',models=['M01 Block 3','M02','M03 Block 3','M04','M05 Block 3'],groups=['Chi phí lương','Chi phí cố định','Suất ăn'],wages=['Lương CT','Lương SV','Lương TV'],tabs=['Lũy kế tháng','Forecast tháng','Kế hoạch','Hôm nay','Hôm qua','Tùy chọn']
let page=0,mode=0,start,end,date,week,month,data={}
const day=(d,n)=>new Date(Date.parse(d)+86400000*n).toISOString().slice(0,10),period=d=>day(d,+d.slice(-2)>=26?7:0).slice(0,7),wk=d=>{let t=day(d,4-(new Date(d).getUTCDay()||7)),y=t.slice(0,4);return y+'-W'+String(Math.ceil(((Date.parse(t)-Date.parse(y+'-01-01'))/86400000+1)/7)).padStart(2,'0')},config=m=>data[m]||[21,2630000000,17500000000,3700000000],pay=d=>data[d]||(working(d)?[165000000,8500000,79000000]:[0,0,0])
function calc(a,b,pl=false){
let cost=[0,0,0,0],salary=[0,0,0,0,0],rev=0,n=0
for(let d=a;d<=b;d=day(d,1)){
let [days,fixed]=config(d.slice(0,7)),k=working(d)?1:0
const gross=paid(d,pay(d));salary[0]+=gross[0];salary[1]+=gross[1];salary[2]+=pl?extraPay(d,2):gross[2]
salary[3]+=k*(data[wk(d)]||[79000000])[0]/(weekDays(d).length||1)
const plan=monthlyCosts(d.slice(0,7)),share=allocation(d,plan)
salary[4]+=share*plan[4];cost[1]+=share*fixed;cost[2]+=share*plan[5];cost[3]+=plan[6]!==''?share*plan[6]:data['meal'+d]?.[0]??data['other'+d]?.[1]??(k*(26+Math.cos(index(d)*.23)*4)*1e6)
rev+=k*(916+((Date.parse(d)/86400000*37)%187))*1e6;n+=k
}
if(pl)for(let d=day(a,-6);d<=b;d=day(d,1))if(period(d)===a.slice(0,7))salary[2]+=pay(d)[2]
cost[0]=sum(salary);return {cost,salary,rev,n}}
function draw(){
if(!authorized)return
today=nowDay()

$('crumb').textContent=names[page];$('nav').innerHTML=each([0,8,1,2,3,4,5,...(admin?[6]:[])],i=>(i===0?'<p>ĐIỀU HÀNH</p>':i===6?'<p>THIẾT LẬP</p>':'')+'<button class="'+(page===i?'on':'')+'" onclick="go('+i+')">'+icon([0,1,2,3,1,4,5,5,3][i])+names[i]+'</button>')
const nav=$('nav'),activeNav=nav.querySelector('.on')
if(activeNav){
 activeNav.setAttribute('aria-current','page')
 if(window.matchMedia('(max-width:850px)').matches)nav.scrollLeft+=activeNav.getBoundingClientRect().left-nav.getBoundingClientRect().left-(nav.clientWidth-activeNav.offsetWidth)/2
}
drawSection()
decorate();document.querySelectorAll('.mhscroll').forEach(x=>x.scrollLeft=x.scrollWidth)
}
const clock=()=>new Date(Date.now()-3600000).toISOString(),nowDay=()=>clock().slice(0,10),short=d=>d.split('-').reverse().join('/'),first=d=>d.slice(0,7)+'-01',last=d=>day(first(day(first(d),31)),-1),prior=d=>{let e=day(first(d),-1);return e.slice(0,8)+(d===last(d)?e.slice(-2):String(Math.min(+e.slice(-2),+d.slice(-2))).padStart(2,'0'))},index=d=>Date.parse(d)/86400000
let today=nowDay(),pick=today,mi=0,li=0
start=first(today);end=today;month=today.slice(0,7);date=today;week=wk(date)
const ago=(x,y)=>!y?x?'Mới':'—':(x>y?'▲ ':x<y?'▼ ':'')+dec(Math.abs(x/y-1)*100)+'%',money=x=>Math.abs(x)>=1e9?dec(x/1e9)+' tỷ':dec(x/1e6)+' tr',range=(a,b)=>a===b?short(a):short(a)+' – '+short(b)
function partsOf(d){let w=[32,26,19,14,9].map((x,i)=>x*(1+.24*Math.sin(index(d)*(i+1)*.17)));return w.map(x=>x/sum(w))}
function liveRev(d){return (mode!==1&&mode!==2&&d===today)?progress(d,(Date.now()-3600000-Date.parse(today))/3600000,0,0)*14500:calc(d,d).rev}
function split(a,b,total){let list=models.map(()=>0);for(let d=a;d<=b;d=day(d,1)){let v=liveRev(d);partsOf(d).forEach((f,i)=>list[i]+=v*f)}return list.map(x=>x*total/(sum(list)||1))}
// Insurance stays separate in the ledger and is included once in the payroll bar.
function costGroups(raw){
 return raw.length?[raw[0]+raw[2],raw[1],raw[3]]:[]
}
function costShare(amount,revenue){
 return Number.isFinite(revenue)&&revenue>0?rate(100*amount/revenue):'—'
}
function costChart(raw,previous,revenue){
 return '<div class="costChart"><small>VND · % doanh thu</small>'+bars(groups,costGroups(raw),costGroups(previous),true,revenue)+'</div>'
}
function bars(labels,values,old,cost=false,revenue=null){
return each(seq(labels.length).sort((i,j)=>values[j]-values[i]),i=>{
let x=values[i],y=old[i],max=Math.max(...values,...old,1)
return '<button class="bar '+(cost?'click':'')+'" '+(cost?'onclick="detail('+i+')"':'disabled')+'><div class=row><b>'+labels[i]+(cost?' ›':'')+'</b><small>'+(labels!==models?'':fmt(x/14500)+' EA　')+money(x)+(cost?'<b class="costShare">'+costShare(x,revenue)+'</b>':'')+'</small></div><div class=tracks><div><div style="width:'+100*x/max+'%"></div><div style="width:'+100*(y??0)/max+'%"></div></div><b style="color:'+(!y||x===y?'#677993':(x>y)!==cost?'#16804e':'#c44848')+'">'+ (y==null?'':ago(x,y))+'</b></div><small class=previous>'+(y==null?'':'Kỳ trước '+money(y))+'</small></button>'})
}
function metrics(a,b){
let r=calc(a,b),n=r.n,z=Math.sin(index(b)*.75+n),qty=(r.rev+(a<=today&&today<=b?liveRev(today)-calc(today,today).rev:0))/14500
return [rate(stats(a,b).st),rate(stats(a,b).oq),rate(stats(a,b).lr),dec(b===today?100*sum(present)/sum(active):97+z)+'%',fmt(b===today?sum(present):1164+z*12),fmt(balance(b)[0]),fmt(qty)].map((x,i)=>!n&&i!==5&&i!==6?'—':x)}
let admin=false,adminTab=0,lineDate=''
function adminPage(){
 if(!admin)return ''
 const tabs=['Chi phí','Kế hoạch & doanh thu','ST model','Tỷ lệ theo line','OQC','Pending Loss','Nhân lực']
 const m=month||today.slice(0,7)
 return '<div id=tabs>'+each(tabs,(label,i)=>'<button class="'+(i===adminTab?'primary':'')+'" onclick="adminTab='+i+';draw()">'+label+'</button>')+'</div>'+
 [entry,()=>picker('month','month',m)+setupPanel(m),master,lineEditor,...[0,1,2].map(i=>()=>operations.editor(i))][adminTab]()
}
const qualityKey=d=>'quality:'+d+':'
function qualityEntries(d){
 const prefix=qualityKey(d)
 return Object.keys(data).filter(k=>k.startsWith(prefix)).map(k=>[k.slice(prefix.length),...data[k]])
}
function lineEditor(){
 const d=lineDate||today
 const rows=qualityEntries(d)
 return box('Chỉ số theo line',picker('lineDate','date',d)+'<p class=sub><a href="https://next.il-sungtech.com/desk/quality/oqc-dashboard" target="_blank" rel="noopener noreferrer">OQC ↗</a> · <a href="https://next.il-sungtech.com/desk/stock/material-request-report" target="_blank" rel="noopener noreferrer">Material Request ↗</a></p><p class=sub>Nhập tỷ lệ theo ngày. Để trống chỉ số chưa có. Lưu lại cùng line để thay thế.</p><form id=lineForm onsubmit="event.preventDefault();storeLine(this)"><label>Line<input name=productionLine required maxlength=80></label><label>OQC (%)<input name=oqc type=number min=0 max=100 step=0.001></label><label>Material Loss (%)<input name=loss type=number min=0 max=100 step=0.001></label><button class=primary>Lưu chỉ số</button><output></output></form>'+table('Line|OQC|Loss|',rows.map(([line,x,y],i)=>[esc(line),x<0?'—':rate(x),y<0?'—':rate(y),'<button onclick="fillLine('+i+')">Sửa</button>'])))
}
function fillLine(i){
 const [line,x,y]=qualityEntries(lineDate||today)[i],f=$('lineForm').elements
 f.productionLine.value=line;f.oqc.value=x<0?'':x;f.loss.value=y<0?'':y
}
function storeLine(form){
 if(!admin)return
 const f=form.elements,d=lineDate||today,name=f.productionLine.value.trim().replace(/\s+/g,' ')
 const vals=[f.oqc,f.loss].map(x=>x.value===''?-1:x.valueAsNumber)
 const line=qualityEntries(d).find(([n])=>n.toLowerCase()===name.toLowerCase())?.[0]||name
 if(operations.ratios(d).some(r=>r[3]!=null&&r[0].toLowerCase()===line.toLowerCase())){form.querySelector("output").textContent=" Line đã nhập số lượng. Vui lòng sửa trong mục OQC.";return}
 if(!line||vals.every(x=>x<0)){form.querySelector('output').textContent=' Nhập line và ít nhất một tỷ lệ.';return}
 putPlan(qualityKey(d)+line,vals);draw()
}
function lineTicker(d){
 const goals=monthlyGoals(d.slice(0,7)),notes=[...(snapshot.lineAlerts||[])]
 for(const [line,oqc,loss] of operations.ratios(d)){
 if(oqc>goals[1])notes.push(line+' · OQC '+rate(oqc))
 if(loss>goals[2])notes.push(line+' · Loss '+rate(loss))
 }
 if(!notes.length)return ''
 const text=notes.map(esc).join('　　 •　　 ')
 return '<div class="lineTicker" tabindex="0" style="--duration:'+Math.max(16,text.length/8)+'s"><b>⚠ '+short(d).slice(0,5)+'</b><div><span>'+text+'</span><span aria-hidden="true">'+text+'</span></div></div>'
}
async function lineGaps(now,prev,id){
 const rank=x=>(parseInt(x.label,10)+16)%24
 if(!now?.kpi||!prev?.kpi)return []
 const common=now.hours.filter(x=>prev.hours.some(y=>y.label===x.label)).sort((x,y)=>rank(x)-rank(y)).at(-1)
 if(!common)return []
 const within=x=>rank(x)<=rank(common)
 const total=rows=>sum(rows.map(x=>x.output))
 async function byLine(report){
 const map=new Map()
 for(const row of report.rows)map.set(row.line,(map.get(row.line)||0)+row.output)
 if(!report.hours.every(within)){
 const names=[...map.keys()]
 async function worker(){
 while(names.length&&revision===id){
 const line=names.pop()
 if(!line||line==='All')throw Error()
 const r=await api(report.date,true,{line})
 if(r.rows.some(x=>x.line!==line)||total(r.hours)!==map.get(line))throw Error()
 map.set(line,total(r.hours.filter(within)))
 }
 }
 await Promise.all([worker(),worker(),worker()])
 }
 if(sum([...map.values()])!==total(report.hours.filter(within)))throw Error()
 return map
 }
 const [a,b]=await Promise.all([byLine(now),byLine(prev)])
 return [...b].map(([line,n])=>[line,n-(a.get(line)||0)]).filter(([,gap])=>gap>0).sort((a,b)=>b[1]-a[1]).map(([line,gap])=>line+' ▼ '+fmt(gap)+' EA · '+common.label)
}
let planMonth=''
function monthlyGoals(m){
 return data['goals'+m]??[window.defaultST??65,.3,1,97,1200,10000,1500000]
}
window.monthST=m=>monthlyGoals(m)[0]
function putPlan(k,values){
 const next={...readLocal('cost',data),[k]:values}
 saveLocal('cost',next)
 data=readLocal('cost',data)
 if(JSON.stringify(data[k])!==JSON.stringify(values))throw Error()
}
window.saveMonthST=(m,n)=>putPlan('goals'+m,[n,...monthlyGoals(m).slice(1)])
function saveSetup(f){
 const values=Array.from(f.querySelectorAll('input'),x=>x.type==='date'?+x.value.slice(-2):x.type==='number'?x.valueAsNumber:amountValue(x))
 const out=f.querySelector('output')
 if(values.some(n=>!Number.isFinite(n)||n<0||n>Number.MAX_SAFE_INTEGER)){out.textContent='Kiểm tra lại giá trị nhập.';return}
 try{putPlan(f.dataset.key,values);out.textContent='Đã lưu trên trình duyệt này.'}
 catch{out.textContent='Không lưu được. Kiểm tra quyền lưu dữ liệu.'}
}
function setupPanel(m){
 const fields=(key,body)=>'<form data-key="'+key+m+'" onsubmit="event.preventDefault();saveSetup(this)" oninput="this.querySelector(\'output\').textContent=\'Chưa lưu thay đổi\'">'+body+'<button class=primary>Lưu thay đổi</button> <output role=status></output></form>'
 const goals=monthlyGoals(m),adj=data['income'+m]??[0,1,0,1]
 const targets=each(kNames,(n,i)=>'<label>'+n+([1,2,5].includes(i)?' tối đa':'')+(i<4?' (%)':'')+(i<4?'<input type=number min="'+(i===0?'0.1':'0')+'" max=100 step="'+(i===0?'0.1':'0.01')+'" required value="'+goals[i]+'">':moneyInput(goals[i]))+'</label>')
 const changes=each(['+ Doanh thu tháng trước chuyển qua','− Phế Samsung khấu trừ'],(n,i)=>'<label>'+n+' (VND)'+moneyInput(adj[2*i])+'</label><label>Ngày ghi nhận<input type=date required min="'+m+'-01" max="'+last(m+'-01')+'" value="'+m+'-'+String(adj[2*i+1]).padStart(2,'0')+'"></label>')
 return '<div class=grid id=monthlySetup>'+box('Kế hoạch vận hành · '+m,fields('goals',targets))+box('Điều chỉnh doanh thu · '+m,'<p class=sub>Nhập số dương. Mỗi khoản tính một lần vào ngày ghi nhận trong báo cáo thực tế và Forecast. Mục tiêu doanh thu giữ nguyên.</p>'+fields('income',changes))+'</div>'
}
function revenueFor(a,b,base){
 let carry=0,scrap=0
 const entries=new Map()
 for(const d of dates(a,b)){
 const row=data['income'+d.slice(0,7)]
 if(!row)continue
 const n=+d.slice(-2),x=n===row[1]?row[0]:0,y=n===row[3]?row[2]:0
 carry+=x;scrap+=y
 if(x||y)entries.set(d,x-y)
 }
 const total=Number.isFinite(base)?base+carry-scrap:null
 const label=v=>v==null?'—':v.toLocaleString('vi-VN')
 const html=entries.size?'<p class=sub>Doanh thu sản lượng '+label(base)+' + chuyển qua '+label(carry)+' − phế Samsung '+label(scrap)+' = <b>'+label(total)+' VND</b></p>':''
 return {total,entries,html}
}
function planOverview(){
 const a=(planMonth||today.slice(0,7))+'-01',b=last(a)
 data=readLocal('cost',data)
 const [,,cost,profit]=monthlyCosts(a.slice(0,7))
 const revenue=Number.isFinite(cost)&&Number.isFinite(profit)?cost+profit:null
 const margin=revenue?100*profit/revenue:null
 const values=[revenue,cost,profit,margin]
 const cards=each(['Doanh thu','Chi phí','Lợi nhuận','Biên lợi nhuận'],(label,i)=>{
 const v=values[i],valid=Number.isFinite(v)
 const note=valid?(i===3?'Lợi nhuận / Doanh thu':v.toLocaleString('vi-VN')+' VND'):i===3&&revenue===0?'Doanh thu bằng 0':i===1||i===2?'Chưa nhập':'Chờ đủ kế hoạch'
 return '<article><b>'+label+'</b><strong>'+(valid?(i===3?rate(v):money(v)):'—')+'</strong><small>'+note+'</small></article>'
 })
 const explanation=revenue==null?'Nhập đủ kế hoạch chi phí và lợi nhuận trong Thiết lập tháng.':'Doanh thu kế hoạch = Chi phí kế hoạch + Lợi nhuận kế hoạch'
 return periodTabs()+picker('planMonth','month',a.slice(0,7))+'<p class=sub>'+range(a,b)+'　·　Kế hoạch tháng · VND</p><div class=cards>'+cards+'</div><div class="grid ops"><article>'+explanation+'</article></div>'
}
function overview(){
if(mode===2)return planOverview()
if(mode===1)return forecastOverview()
if(!sample)return liveOverview()
let a=[first(today),first(today),first(today),today,day(today,-1),start][mode],b=[today,last(today),last(today),today,day(today,-1),end][mode],u=a===b?day(a,-1):first(a)===a?first(prior(a)):prior(a),w=a===b?u:prior(b)
if(u>w)u=w
let r=calc(a,b),old=calc(u,w),c=r.cost,v=r.rev+(a<=today&&today<=b?liveRev(today)-calc(today,today).rev:0)
let total=sum(c),p=v-total
window.parts=c;window.sal=r.salary;window.oldData=old
let comp='So với '+range(u,w),legend='<div class=legend><span>'+dot(0)+'Kỳ chọn</span><span>'+dot(1)+comp+'</span></div>'
let actual=metrics(a,b),mtd=metrics(first(b),b)
return '<div id=tabs>'+each(tabs,(t,i)=>'<button class="'+(i===mode?'primary':'')+'" onclick="mode='+i+';if(mode===1||mode===2)sample=false;draw()">'+t+'</button>')+'</div>'+(mode===5?'<form class=row onsubmit="event.preventDefault();if(x.value<=y.value){start=x.value;end=y.value;draw()}else alert(\'Kiểm tra ngày kết thúc\')"><label>Từ ngày<input id=x type=date min=2020-01-01 max=2035-12-31 required value='+a+'></label><label>Đến ngày<input id=y type=date min=2020-01-01 max=2035-12-31 required value='+b+'></label><button>Áp dụng</button></form>':'')+'<p class=sub>'+range(a,b)+'　·　Theo ngày phát sinh　·　VND</p><div class=cards>'+each(['Doanh thu','Chi phí','Lợi nhuận','Biên lợi nhuận'],(t,i)=>'<article><div class=row><b>'+t+'</b>'+icon([1,5,1,0][i])+'</div><strong>'+(i===3?v?dec(p/v*100)+'%':'—':money([v,total,p][i]))+'</strong><small>'+['Theo sản lượng','Tổng 3 nhóm','Sau chi phí','Trên doanh thu'][i]+'</small></article>')+'</div>'+'<p class=sub>MH dùng sản lượng mô phỏng. Ngày chưa nhập lương dùng giờ và chi phí mẫu. </p><div class="grid labor">'+alertPanel(a,b,c,r.salary)+mhCharts(a,b)+'</div>'+gauges(a,b,actual,mtd)+'<div class=grid>'+box('Doanh thu theo model',legend+bars(models,split(a,b,v),split(u,w,old.rev)))+box('Cơ cấu chi phí',legend+costChart(c,old.cost,v)+'<p class=sub>Chọn nhóm để xem chi tiết</p>')+'</div>'+daily()}
function detail(i){
 const {a,b}=selected()
 const r=isSample()?{salary:window.sal,cost:window.parts}:mode===1?snapshot.projected:costsFor(a,b)
 const amount=costGroups(r.cost)[i]
 const rows=i===0?[...wages,'Viettech','Lương người nước ngoài','Bảo hiểm'].map((k,j)=>[k,fmt(j===5?r.cost[2]:r.salary[j])]):[[groups[i],fmt(amount)]]
 if(i===0)rows.push(['<b>Tổng chi phí lương</b>',fmt(amount)])
 $('pop').innerHTML=title(groups[i])+table('Khoản mục|VND',rows)+(i===0?'<p class=sub>CT, SV và TV đã gồm lương phát sinh phân bổ.</p>':'')+'<button onclick="pop.close()">Đóng</button>'
 $('pop').showModal()
}
const lines=['Line 01','Line 02','Line 03'],share=(d,m,l)=>(m?partsOf(d)[m-1]:1)*(l?[.45,.33,.22][l-1]+[.04,-.04,0][l-1]*Math.sin(index(d)):1)
function progress(d,h,m,l){let weights=seq(24).map(i=>1+.46*Math.sin(i*1.5+index(d)+m+l)),full=calc(d,d).rev/14500*share(d,m,l);return Math.round(full*(sum(weights.slice(0,Math.floor(h)))+(weights[Math.floor(h)]||0)*(h%1))/sum(weights))}
const timeAt=h=>new Date(3600000*(8+h)+1).toISOString().slice(11,16)
let mixMonth=false
function modelMix(h){
let a=mixMonth?first(pick):pick,total=0,block=0,blockModels=[0,2,4]
for(let d=a;d<=pick;d=day(d,1)){
let t=d===pick?h:24
total+=d===pick?progress(d,t,0,li):calc(d,d).rev/14500*share(d,0,li)
block+=sum(blockModels.map(i=>progress(d,t,i+1,li)))
}
total=Math.round(total);block=Math.min(total,block)
let pct=total?Math.round(block/total*1000)/10:0
return '<article id=mix style="margin-bottom:18px"><div class=row><h2 style="margin:0">Tỷ trọng sản lượng theo nhóm model</h2><div>'+each(['Ngày chọn','Lũy kế tháng'],(s,i)=>'<button class="'+(+mixMonth===i?'primary':'')+'" onclick="mixMonth=!!'+i+';draw()">'+s+'</button>')+'</div></div><p class=sub>'+range(a,pick)+' · '+(lines[li-1]||'Tất cả line')+' · Tất cả model · Phân nhóm mô phỏng</p>'+(total?'<div class=legend style="justify-content:space-evenly;gap:24px;padding:12px"><div class=ring style="background:conic-gradient('+colors[0]+' '+pct+'%,'+colors[1]+' 0)"><b style="font-size:17px;color:#10294a">'+fmt(total)+'<small>Tổng EA</small></b></div>'+each(['Block 3','Smart'],(s,i)=>'<div style="flex:1;min-width:190px"><b style="font-size:16px;color:#132948">'+dot(i)+s+'</b><strong style="color:#10294a">'+dec(i?100-pct:pct)+'%</strong><b style="font-size:15px">'+fmt(i?total-block:block)+' EA</b><p>'+models.filter((_,k)=>blockModels.includes(k)===!i).join(' · ')+'</p></div>')+'</div>':'<p>Chưa có sản lượng trong kỳ này.</p>')+'</article>'}
function production(){
let h=Math.max(.0001,(Date.now()-3600000-Date.parse(today))/3600000),until=pick===today?h:24,prev=day(pick,-1),t=progress(today,h,0,0),c=calc(first(today),today).rev/14500-progress(today,24,0,0)+t
let options=(items,k,j)=>'<select onchange="'+k+'=this.selectedIndex;draw()">'+each(items,(x,i)=>'<option '+(i===j?'selected':'')+'>'+x+'</option>')+'</select>'
let times=[...seq(Math.ceil(until)).filter(t=>t===0||until-t>=1/60),until],values=[pick,prev].map(d=>times.map(x=>progress(d,x,mi,li))),max=Math.max(...values.flat(),1),x=i=>65+780*times[i]/until,y=v=>229-195*v/max
let plot=curves(times.map(timeAt),values,true)+'<p class=sub>⚠ Sản lượng giảm từ 10% so với hôm trước · ST line '+lineST(pick).map(([l,v])=>l+' '+rate(v)).join(' · ')+'</p>'
return '<p class=sub>Ngày sản xuất '+short(today)+' · Từ 08:00 đến 08:00 hôm sau · Giờ Việt Nam · Mô phỏng cập nhật mỗi phút</p><div class=cards>'+each(['Lũy kế tháng','Forecast tháng','Hôm nay','Ngày tùy chọn'],(s,i)=>'<article><b>'+s+'</b><strong>'+fmt([c,calc(first(today),last(today)).rev/14500,t,progress(pick,until,0,0)][i])+'</strong>'+(i===3?'<input type=date value="'+pick+'" max="'+today+'" onchange="if(this.value&&this.validity.valid){pick=this.value;draw()}">':'<small>EA · '+[short(first(today))+' – '+short(today),'Đến '+short(last(today)),timeAt(h)][i]+'</small>')+'</article>')+'</div>'+box('So sánh sản lượng lũy kế theo giờ','<div class=row><div class=legend>'+options(['Tất cả model',...models],'mi',mi)+options(['Tất cả line',...lines],'li',li)+'</div><button onclick="pick=today;draw()">Xem hôm nay</button></div><p class=legend>'+each([pick,prev],(d,i)=>'<b>'+'<i style=background:'+ink[i]+'></i>'+short(d)+' · '+fmt(values[i].at(-1))+' EA</b>')+' · Đến '+timeAt(until)+'</p>'+plot)+'<br>'+modelMix(until)+compare(until,prev)}
setInterval(()=>{if(authorized&&!document.hidden&&isSample()&&(page===2||page===0&&!$('pop').open&&mode!==5)&&!document.activeElement.matches('input,select')){if(pick===today)pick=nowDay();today=nowDay();draw()}},60000)
const ink=['#184abc','#03986d','#de7429']
function curves(labels,series,hour=false){
let n=labels.length,W=Math.max(960,n*(hour?60:72)+105),x=i=>n===1?W/2:63+i*(W-110)/(n-1),lo=Math.min(0,...series.flat()),hi=Math.max(1,...series.flat()),y=v=>(hour?271:243)-(hour?220:197)*(v-lo)/(hi-lo)
return '<div class=scroll><svg class=curve style="min-width:'+W*.88+'px" viewBox="0 0 '+W+' 340">'+each(seq(5),i=>{
let v=lo+(hi-lo)*i/4
return '<path d="M54 '+y(v)+'H'+(W-20)+'" stroke="#dce5ee" stroke-dasharray="4 4"/><text text-anchor="end" x="49" y="'+(y(v)+4)+'">'+fmt(v)+'</text>'})+'<path d="M54 '+y(0)+'H'+(W-20)+'" stroke="#a6b7cf"/>'+each(series,(s,j)=>'<polyline fill="none" stroke="'+ink[j]+'" stroke-linejoin="round" stroke-width="3.2" '+(hour&&j?'stroke-dasharray="7 4"':'')+' points="'+s.map((v,i)=>x(i)+','+y(v)).join(' ')+'"/>'+each(s,(v,i)=>'<circle cx="'+x(i)+'" cy="'+y(v)+'" r="4.5" stroke="white" stroke-width="2" fill="'+ink[j]+'"/>'+(hour?'<text class=qty x="'+x(i)+'" y="'+(y(v)+(j===(series[0][i]>=series[1][i]?0:1)?-13:22))+'" fill="'+ink[j]+'">'+fmt(v)+'</text>':'')))+(hour?'':each(labels,(_,i)=>{
let top=-10
return each(seq(series.length).sort((a,b)=>series[b][i]-series[a][i]),j=>{
let v=series[j][i],pos=y(v)-13
if(pos<top+18)pos=Math.max(y(v)+19,top+18)
top=pos
return '<text class="qty" x="'+x(i)+'" y="'+pos+'" fill="'+ink[j]+'">'+dec(v)+'</text>'})
}))+each(labels,(l,i)=>'<text x="'+x(i)+'" y="324">'+l+'</text>'+(hour&&i&&series[1][i]>series[1][i-1]&&series[0][i]-series[0][i-1]<=.9*(series[1][i]-series[1][i-1])?'<text class="blink" x="'+x(i)+'" y="308">⚠</text>':'')+(!hour&&i<series[0].length?'<rect fill="transparent" x="'+(x(i)-14)+'" width="28" height="300" onpointerenter="readDay('+i+')" onclick="readDay('+i+')"/>':''))+'</svg></div>'}
let daysView=[],datesView=[]
function readDay(i){$('dayInfo').innerHTML=dayLabel(i)}
function dayLabel(i){return '<b>'+short(datesView[i])+'</b>'+each(['Doanh thu','Lợi nhuận','Chi phí'].slice(0,daysView[i].length),(s,j)=>'<span style="color:'+ink[j]+'">● '+s+'　<b>'+dec(daysView[i][j])+'</b></span>')}
function daily(){
daysView=[];datesView=[]
for(let d=first(today);d<=today;d=day(d,1)){
if(!working(d))continue
let r=calc(d,d)
if(!r||!Number.isFinite(r.rev)||!r.cost?.length||!r.cost.every(Number.isFinite))continue
let v=d===today?progress(d,(Date.now()-3600000-Date.parse(today))/3600000,0,0)*14500:r.rev,c=sum(r.cost)
if(!Number.isFinite(v))continue
datesView.push(d);daysView.push([v,v-c,c].map(n=>n/1e6))
}
if(!daysView.length)return box('Kết quả kinh doanh theo ngày','Chưa có dữ liệu tháng này')
return box('Kết quả kinh doanh theo ngày · '+today.slice(5,7)+'/'+today.slice(0,4),'<small>Triệu VND · Chỉ hiển thị ngày làm việc có dữ liệu</small><div class=legend id=dayInfo>'+dayLabel(daysView.length-1)+'</div>'+curves(datesView.map(d=>d.slice(-2)),seq(3).map(j=>daysView.map(r=>r[j]))))}
function compare(until,prev){
let panels=each([models,lines],(items,j)=>{
let rows=items.map((s,i)=>[s,...[pick,prev].map(d=>progress(d,until,j?mi:i+1,j?i+1:li))]).sort((a,b)=>b[1]-a[1]),max=Math.max(1,...rows.flatMap(r=>r.slice(1)))
return box((j?'Theo line':'Theo model')+' · '+timeAt(until),'<div class=legend><span style="color:'+ink[0]+'">● '+short(pick)+'</span><span style="color:'+ink[1]+'">● '+short(prev)+'</span> · EA</div>'+each(rows,([name,a,b])=>'<div class=pairbar><div class=row><b>'+(b&&a<=b*.9?warn:'')+name+'</b><b style="color:'+(a>=b?ink[1]:'#bf4148')+'">'+ago(a,b)+'</b></div>'+each([a,b],(v,k)=>'<div class=lane><div><div style="width:'+100*v/max+'%;background:'+ink[k]+'"></div></div><b>'+fmt(v)+'</b></div>')+'</div>'))})
return '<div class=grid>'+panels+'</div>'+box('Hiệu suất ST theo model · '+pick.slice(5,7)+'/'+pick.slice(0,4),'<div class="row totalST"><b>Hiệu suất ST tổng · Toàn nhà máy</b><strong>'+rate(stats(first(pick),pick).st)+'</strong></div><p class=sub>Vạch chuẩn 95% · Xếp hạng theo hiệu suất tháng mô phỏng</p>'+each(models,(s,i)=>{let v=98-i*2.1;return '<div class=st><b>'+s+'</b><div><div style="width:'+v+'%;background:'+(v>=95?ink[1]:ink[2])+'"></div></div><b>'+dec(v)+'%</b></div>'}))}
function downloadReport(){
let rows=Array.from(document.querySelectorAll('.ledger tr')),c=document.createElement('canvas'),ctx=c.getContext('2d'),W=1600,H=245+rows.length*39
c.width=W*2;c.height=H*2;ctx.scale(2,2)
function rect(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
function txt(t,x,y,size,color,bold=false,right=false){ctx.font=(bold?'bold ':'')+size+'px Arial';ctx.textAlign=right?'right':'left';ctx.fillStyle=color;ctx.fillText(t,x,y)}
rect(0,0,W,H,'white');rect(0,0,W,107,'#061e48');rect(0,0,10,107,'#59bf86')
txt('IL-SUNG TECH    /    REVENUE SIMULATION',37,36,17,'#86e5b4',true)
txt('Kết quả kinh doanh   •   '+month.slice(5)+'/'+month.slice(0,4),37,81,32,'white',true)
txt(simMode==='forecast'?'FORECAST':'THỰC TẾ',1560,40,17,'#86e5b4',true,true)
txt((unit===1?'VND':'Triệu VND')+'   /   Đơn giá VND/EA   /   Số âm trong ngoặc',1560,78,18,'white',false,true)
let q=weekly().all
each(['Doanh thu điều chỉnh','Tổng chi phí','Lợi nhuận','Biên lợi nhuận'],(l,i)=>{txt(l,40+i*390,139,17,'#536582');txt(q[[7,18,20,21][i]]==null?'—':i===3?q[21]==null?'—':dec(q[21])+'%':money(q[[7,18,20][i]]),40+i*390,172,25,'#10396a',true)})
rows.forEach((row,i)=>{let y=190+39*i,sub=row.classList.contains('subtotal'),w=1250/(row.cells.length-1)
rect(25,y,1550,39,!i?'#153868':sub?'#dceaf6':i%2?'#f4f8fc':'white')
if(i)rect(1575-w,y,w,39,sub?'#bfead4':'#e7f6f0')
Array.from(row.cells).forEach((td,j)=>{let v=td.innerText.replace('↳ ', '').split('\n');v.forEach((s,k)=>txt(s,j?312+w*j:36,y+(v.length>1?16+k*17:26),v.length>1?14:17,!i?'white':s.startsWith('(')?'#b93242':'#10294a',sub||!i||j===row.cells.length-1,!!j))})})
txt('CT & SV theo tháng dương lịch    •    TV từ 26 tháng trước đến 25 tháng này    •    Δ so với tuần trước',35,H-20,16,'#516580')
let a=document.createElement('a');a.download='IL-SUNG-Revenue-'+month+'.png';a.href=c.toDataURL();a.click()}
function picker(k,t,v){return '<input aria-label="'+k+'" style="width:auto" type='+t+' value="'+v+'" onchange="if(this.value){'+k+'=this.value;draw()}">'}
const kNames=['Hiệu suất ST','Tỷ lệ lỗi OQC','Material Loss Rate','Tỷ lệ đi làm','Nhân lực Working','Pending Loss','Sản lượng (EA)']
function gauges(a,b,actual,mtd){
const limits=monthlyGoals(b.slice(0,7))
const goals=limits.map((v,i)=>([1,2,5].includes(i)?'≤ ':'')+v.toLocaleString('vi-VN')+(i<4?'%':''))
return '<section class=ops><div class=row><h2>Chỉ số vận hành</h2><small>'+range(a,b)+'　·　Vạch dọc là kế hoạch hoặc ngưỡng chuẩn</small></div><div class=meters>'+each(kNames,(n,i)=>{
let v=Number(actual[i].replaceAll('.','').replace(',','.').replace('%','')),g=limits[i],limit=[1,2,5].includes(i),ok=limit?v<=g:v>=g,scale=Math.max(g*1.18,v||0,0.01),color=isNaN(v)?'#8293aa':ok?'#189966':i===6?'#2058ab':'#dc7239'
return '<article style="--accent:'+color+'"><b>'+n+'</b><strong>'+actual[i]+'</strong><div class=meter><div style="width:'+((v||0)/scale*100)+'%"></div><em style="left:'+100*g/scale+'%"></em></div><small>Lũy kế tháng <b>'+mtd[i]+'</b></small><small>'+(i===4?'Định biên':limit?'Ngưỡng':'Kế hoạch')+' <b>'+goals[i].split(' ·')[0]+'</b></small></article>'})+'</div></section>'}
let unit=1000000
let simMode='actual',ledger=null
function ledgerRange(){
 const a=month+'-01',forecast=simMode==='forecast'
 const b=forecast||last(a)<today?last(a):today
 return {a,b,forecast,key:[a,b,simMode,today].join(':')}
}
async function loadLedger(){
 const {a,b,forecast,key}=ledgerRange()
 if(ledger?.key===key)return
 const state=ledger={key,loading:true}
 try{
 if(forecast){
 const fc=await fetchForecast(a,b,()=>ledger===state)
 if(state!==ledger)return
 if(fc?.price==null)throw Error('Thiếu đơn giá GMES.')
 const days=projectDays(a,b,fc.weeks,fc.outputs)
 let qty=0
 state.rows=days.map(({d,base,qty:n})=>{
 if(n==null)throw Error('Chưa có tuần dự báo trên NextERP.')
 const previous=Math.round(qty*fc.price)
 qty+=n
 return {d,base,qty:n,amount:Math.round(qty*fc.price)-previous}
 })
 state.bases=new Map(state.rows.map(r=>[r.d,r.base]))
 }else{
 const {revenue:r}=await api(b,true,{report:'revenue',period:'month'})
 if(!Number.isFinite(r.amount))throw Error()
 const amounts=new Map(b===a?[[a,r.amount]]:r.daily.map(x=>[x.date,x.amount]))
 const reconcile=Math.abs(sum([...amounts.values()])-r.amount)>1
 state.missing=r.missing
 state.rows=dates(a,b).map(d=>({d,amount:amounts.get(d)??0,qty:0}))
 const queue=state.rows.filter(x=>reconcile||amounts.has(x.d))
 async function worker(){
 while(queue.length&&state===ledger){
 const row=queue.shift()
 const result=await api(row.d,true,{report:'revenue',period:'day'}).catch(()=>null)
 row.qty=result?.revenue?.qty??null
 if(reconcile)row.amount=result?.revenue?.amount??NaN
 }
 }
 await Promise.all([worker(),worker(),worker()])
 if(!(Math.abs(sum(state.rows.map(x=>x.amount))-r.amount)<=1))throw Error('Chi tiết GMES chưa khớp tổng tháng. Vui lòng cập nhật lại.')
 }
 }catch(e){state.error=e.message?.startsWith('Chi tiết')||e.message?.startsWith('Thiếu đơn')||e.message?.startsWith('Chưa có tuần')?e.message:'Không tải được báo cáo NextERP.'}
 if(ledger!==state)return
 state.loading=false
 if(page===1)draw()
 if(!$('screen').hidden&&slide===2)showTV()
}
function weekly(){
 const {a,b,forecast}=ledgerRange(),weeks=[]
 const adj=data['income'+month]||[0,1,0,1]
 function group(rows){
 const start=rows[0].d,end=rows.at(-1).d
 const c=costsFor(start,end,ledger.bases)
 const q=Array(26).fill(null)
 q[0]=rows.filter(r=>working(r.d)).length
 q[2]=rows.every(x=>Number.isFinite(x.qty))?sum(rows.map(x=>x.qty)):null
 q[3]=sum(rows.map(x=>x.amount))
 q[4]=rows.some(r=>+r.d.slice(-2)===adj[3])?-adj[2]:0
 q[6]=rows.some(r=>+r.d.slice(-2)===adj[1])?adj[0]:0
 q[7]=revenueFor(start,end,q[3]).total
 if(c.total!=null){
 c.salary.forEach((x,i)=>q[i+8]=x)
 q[13]=c.cost[0]+c.cost[2];q[14]=c.cost[3];q[15]=c.cost[2];q[16]=c.cost[1]
 q[18]=c.total
 if(!ledger.missing&&!(forecast&&c.missing)){
 q[20]=q[7]-q[18];q[19]=q[20]-q[6];q[21]=q[7]?q[20]/q[7]*100:null
 }
 if(q[2]){q[23]=q[18]/q[2];q[24]=q[20]==null?null:q[20]/q[2]}
 q[25]=q[7]?q[18]/q[7]*100:null
 }
 q[22]=q[2]?q[7]/q[2]:null
 return {start,end,v:q,missing:c.missing}
 }
 for(const row of ledger.rows){
 const w=wk(row.d)
 if(weeks.at(-1)?.w!==w)weeks.push({w,rows:[]})
 weeks.at(-1).rows.push(row)
 }
 for(const w of weeks)Object.assign(w,group(w.rows))
 const total=group(ledger.rows)
 return {weeks,all:total.v,b,partial:total.missing||ledger.missing}
}
function weeklyTV(){
 if(ledgerRange().a>today&&simMode==='actual')return 'Chưa đến kỳ'
 loadLedger()
 return ledger.loading?'Đang tải…':ledger.error||hist(weekly().weeks)
}
function hist(weeks){
let ids=[7,18,20],vals=weeks.flatMap(r=>ids.map(i=>r.v[i])),min=Math.min(0,...vals),max=Math.max(1,...vals),factor=152/(max-min),base=26+max*factor,width=900/weeks.length
return '<div class=legend>'+each(['Doanh thu điều chỉnh','Tổng chi phí','Lợi nhuận'],(s,i)=>'<span>'+dot(i)+s+'</span>')+' · Triệu VND</div><svg class="plot hist" viewBox="0 0 920 230"><path d="M0 '+base+'H920" stroke="#bacbdc"/>'+each(weeks,(r,j)=>'<g>'+each(ids,(id,k)=>{let n=r.v[id];if(n==null)return '';let x=10+(j+.5)*width+(k-1)*width*.245,h=Math.abs(n*factor),y=n<0?base:base-h;return '<rect rx="3" x="'+(x-width*.1)+'" y="'+y+'" width="'+width*.2+'" height="'+h+'" fill="'+(n<0?'#d85558':colors[k])+'"><title>'+fmt(n)+' VND</title></rect><text x="'+x+'" y="'+(n<0?y+h+14:y-6)+'">'+fmt(n/1e6)+'</text>'})+'<text x="'+(10+(j+.5)*width)+'" y="217">'+r.w.slice(5)+'</text></g>')+'</svg>'}
function report(){
data=readLocal('cost',data)
const controls='<div class=row>'+picker('month','month',month)+'<div id=tabs>'+each(['Lũy kế thực tế','Forecast tháng'],(t,i)=>'<button class="'+((simMode==='forecast')===!!i?'primary':'')+'" onclick="simMode=this.value;draw()" value="'+(i?'forecast':'actual')+'">'+t+'</button>')+'</div><button onclick="ledger=null;draw()">Cập nhật</button><button onclick="unit=unit===1?1000000:1;draw()">Đơn vị · '+(unit===1?'VND':'Triệu VND')+' ⇄</button></div>'
if(month+'-01'>today&&simMode==='actual')return controls+'<p>Chưa đến kỳ.</p>'
loadLedger()
if(ledger.loading||ledger.error)return controls+'<p class=sub>'+(ledger.error||'Đang tổng hợp NextERP…')+'</p>'
let {weeks,all,b,partial}=weekly(),labels=['Ngày làm việc','','Sản lượng (EA)','Doanh thu sản xuất','Trừ tiền phế','','Chuyển từ tháng trước','Doanh thu điều chỉnh','Lương CT','Lương SV','Lương TV','Viettech','Lương người nước ngoài','Chi phí lương','Tiền ăn','Bảo hiểm','Chi phí cố định','','Tổng chi phí','Lãi chưa tính chuyển kỳ','Lợi nhuận gồm chuyển kỳ','Biên lợi nhuận','Doanh thu / EA','Chi phí / EA','Lãi / EA','Chi phí / Doanh thu']
function cell(x,i){if(x==null)return '—';let v=[21,25].includes(i)?dec(Math.abs(x))+'%':i<3||i>21||unit===1?fmt(Math.abs(x)):dec(Math.abs(x)/unit);return x<0?'<span style="color:#bc343d">('+v+')</span>':v}
const order=[0,2,3,4,6,7,8,9,10,11,12,15,13,14,16,18,19,20,21,22,23,24,25]
let rows=order.flatMap(i=>{
 const row=[labels[i],...weeks.map(r=>cell(r.v[i],i)),cell(all[i],i)]
 return [7,18,20].includes(i)?[row,['↳ Δ so với tuần trước',...weeks.map((r,j)=>j&&r.v[i]!=null&&weeks[j-1].v[i]!=null?cell(r.v[i]-weeks[j-1].v[i],i):'—'),'—']]:[row]
})
let html=table('Khoản mục|'+weeks.map(r=>r.w.slice(5)+'<br>'+short(r.start).slice(0,5)+'–'+short(r.end).slice(0,5)).join('|')+'|Tổng tháng',rows).replace(/<tr><td>(Doanh thu điều chỉnh|Chi phí lương|Tổng chi phí|Lợi nhuận gồm chuyển kỳ|↳)/g,'<tr class="subtotal"><td>$1')
return controls+'<p class=sub>'+range(month+'-01',b)+' · '+all[0]+' / '+monthDays(month).length+' ngày làm việc'+(partial?' · Tạm tính':'')+'</p><div class=cards>'+each([7,18,20,21],i=>'<article><b>'+labels[i]+'</b><strong>'+(all[i]==null?'—':i===21?cell(all[i],i):money(all[i]))+'</strong><small>'+([18,20].includes(i)&&Number.isFinite(data[month]?.[i===18?2:3])?'Kế hoạch '+money(data[month][i===18?2:3]):'Tháng '+month.slice(5))+'</small></article>')+'</div>'+box('Biến động theo tuần',hist(weeks))+'<br>'+box('<span class=row> Lợi nhuận · '+month+'<button class=primary onclick="downloadReport()">↓ Tải ảnh PNG</button></span>','<p class=sub>VND/EA · Số âm trong ngoặc · Theo ngày phát sinh</p><div class=ledger>'+html+'</div>')}
let slide=0,playing=true,rotation
function showTV(n=0){
slide=(slide+n+3)%3
let el=$('screen'),tmp=document.createElement('div')
tmp.innerHTML=overview()
let selected=s=>tmp.querySelector(s).outerHTML
el.innerHTML='<div class=row><b>IL-SUNG TECH　 /　 '+['Tổng quan điều hành','Chỉ số vận hành','Revenue Simulation'][slide]+'</b><span class=tag>'+(slide===2?(simMode==='forecast'?'Forecast':'Thực tế'):sample?'Mô phỏng':mode===2?'Kế hoạch':'NextERP')+' · '+(slide===2?month:tmp.querySelector('.sub').innerText.split('　')[0])+'</span><div><button onclick="showTV(-1)">‹</button> <button onclick="playing=!playing;showTV()">'+(playing?'Tạm dừng':'Phát')+'</button> <button onclick="showTV(1)">›</button> <button onclick="stopTV()">Thoát</button></div></div><div id=stage>'+(slide===2?box('Biến động theo tuần · '+month,weeklyTV()):selected('.cards')+(slide===0?selected('.grid:not(.labor)'):selected('.ops')))+'</div>'
let st=$('stage');st.style.zoom=Math.min(1.4,(innerHeight*.91-70)/st.scrollHeight,innerWidth/1270)
clearTimeout(rotation);if(playing)rotation=setTimeout(()=>showTV(1),15000)}
function startTV(){if(!authorized)return;ensureOverview();slide=page===1?2:0;playing=true;$('screen').hidden=false;document.body.classList.add('tv');showTV();document.documentElement.requestFullscreen?.().catch(()=>{})}
function stopTV(){clearTimeout(rotation);$('screen').hidden=true;$('screen').replaceChildren();document.body.classList.remove('tv');if(document.fullscreenElement)document.exitFullscreen()}
document.onfullscreenchange=()=>{if(!document.fullscreenElement)stopTV()}
window.onresize=()=>{if(!$('screen').hidden)showTV()}
document.onkeydown=e=>{if(!$('screen').hidden){if(e.key==='Escape')stopTV();if(e.key==='ArrowRight')showTV(1);if(e.key==='ArrowLeft')showTV(-1)}}
setInterval(()=>$('tick').textContent=new Date().toLocaleTimeString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}),1000)
function moneyInput(n,negative=false){
 const value=n===''?'':n.toLocaleString('en-US',{maximumFractionDigits:0})
 return '<input type=text inputmode=numeric required data-money pattern="'+(negative?'-?':'')+'[0-9]{1,3}(,[0-9]{3})*" oninput="groupMoney(this)" value="'+value+'">'
}
function groupMoney(el){
 const raw=el.value, pos=el.selectionStart
 if(!/^-?[\d,]*$/.test(raw))return
 const left=raw.slice(0,pos).replaceAll(',','').length
 el.value=raw.replaceAll(',','').replace(/\B(?=(\d{3})+(?!\d))/g,',')
 let cursor=0,count=0
 while(cursor<el.value.length&&count<left)if(el.value[cursor++]!==',')count++
 el.setSelectionRange(cursor,cursor)
}
const amountValue=input=>Number(input.value.replaceAll(',',''))
function form(k,labels,values){
 return '<form novalidate onsubmit="event.preventDefault();saveAmounts(this)" oninput="this.querySelector(\'output\').textContent=\'Chưa lưu thay đổi\'" data-key="'+k+'">'+each(labels,(x,i)=>(i===7?'<h3>Lương phát sinh trong tháng</h3><p class=sub>Tiền thưởng và phụ cấp được cộng vào lương từng nhóm theo ngày phân bổ. Để trống nếu không phát sinh.</p>':'')+'<label>'+x+(i===0&&x.startsWith('Số ngày')?'<input type=number readonly required min=1 max=31 value="'+values[i]+'">':moneyInput(values[i],x.startsWith('Lợi')))+'</label>')+'<button class=primary>Lưu thay đổi</button> <output role=status style="display:block;margin-top:10px"></output></form>'
}
function saveAmounts(f){
 const k=f.dataset.key,msg=f.querySelector('output'),v=[]
 msg.style.color='#a42c21'
 for(const [i,input] of Array.from(f.querySelectorAll('input')).entries()){
 const raw=input.value.trim()
 const digits=/^-?\d+$|^-?\d{1,3}([,. ]\d{3})+$/.test(raw)
 const n=Number(raw.replace(/[,. ]/g,''))
 if(!(digits||i>=7&&!raw)||!Number.isSafeInteger(n)||n<0&&!(k.length===7&&i===3)||input.type==='number'&&(n<1||n>31)){
 msg.textContent='Kiểm tra '+input.parentNode.textContent
 input.focus();return
 }
 v.push(n)
 }
 try{
 const next={...readLocal('cost',data),[k]:v}
 saveLocal('cost',next)
 const check=readLocal('cost',null)
 if(JSON.stringify(check?.[k])!==JSON.stringify(v))throw Error()
 data=check;resetOverview()
 }catch{msg.textContent='Chưa lưu được. Kiểm tra quyền lưu dữ liệu trên trình duyệt.';return}
 if(page!==6){draw();return}
 refreshRegister()
 f.querySelectorAll('input').forEach((x,i)=>x.value=x.type==='number'?v[i]:v[i].toLocaleString('en-US'))
 msg.style.color='#087750'
 msg.textContent='✓ Đã lưu '+k+' trên trình duyệt này · '+new Date().toLocaleTimeString('vi-VN')
}
function extraPay(d,i){
 const plan=data[d.slice(0,7)]
 if(!plan?.[7+i]||!working(d))return 0
 return distributed(plan[7+i],d,monthDays(d.slice(0,7)))
}
function paid(d,base){return base.map((v,i)=>v+extraPay(d,i))}
function manualPay(d){
 const existing=data[d]
 const values=[...(existing||['','','']),...(data['hours'+d]||['',''])]
 const dialog=$('pop')
 dialog.innerHTML=title('Nhập tay lương và giờ công')+'<form id=manual><label>Ngày làm việc<input type=date required value="'+d+'" onchange="if(this.value)manualPay(this.value)"></label>'+each([...wages,'Giờ không OT','Giờ OT'],(n,i)=>'<label>'+n+(i<3?moneyInput(values[i]):'<input type=number step=any min=0 required value="'+values[i]+'">')+'</label>')+'<button class=primary>Lưu ngày '+short(d)+'</button> <button type=button onclick="document.getElementById(&quot;pop&quot;).close()">Hủy</button></form>'
 $('manual').onsubmit=e=>{
 e.preventDefault()
 const v=Array.from(e.target.querySelectorAll('input:not([type=date])'),amountValue)
 if(existing&&!confirm('Thay dữ liệu lương và giờ công ngày '+short(d)+'?'))return
 const next={...data,[d]:v.slice(0,3),['hours'+d]:v.slice(3)}
 saveLocal('cost',next);data=next;date=d;week=wk(d);month=d.slice(0,7);dialog.close();resetOverview();draw()
 $('msg').textContent='Đã lưu lương và giờ công ngày '+short(d)
 }
 if(!dialog.open)dialog.showModal()
}
function monthlyCosts(m){
 const a=data[m]||[21,'','',''],old=data['adjust'+m]
 return [monthDays(m).length,...a.slice(1,4),a[4]??old?.[3]??'',a[5]??old?.[4]??'',a[6]??'',a[7]??0,a[8]??0,a[9]??0]
}
function distributed(amount,d,days){
 const i=days.indexOf(d)
 if(i<0)return 0
 return Math.round(amount*(i+1)/days.length)-Math.round(amount*i/days.length)
}
function working(d){
 const saved=data['calendar'+d.slice(0,7)]
 return saved?saved.includes(+d.slice(-2)):new Date(d).getUTCDay()!==0
}
function monthDays(m){return dates(m+'-01',last(m+'-01')).filter(working)}
function weekDays(d){
 const mon=day(d,1-(new Date(d).getUTCDay()||7))
 return dates(mon,day(mon,6)).filter(working)
}
function calendarForm(m){
 const list=dates(m+'-01',last(m+'-01'))
 const weeks=[...new Set(list.map(wk))]
 return '<form class=workCalendar onsubmit="event.preventDefault();saveCalendar(this)" onchange="countCalendar(this)">'+each(weeks,w=>'<div><b>'+w.slice(5)+'</b>'+each(list.filter(d=>wk(d)===w),d=>'<label><input type=checkbox value="'+Number(d.slice(-2))+'" '+(working(d)?'checked':'')+'><span>'+['CN','T2','T3','T4','T5','T6','T7'][new Date(d).getUTCDay()]+'<br>'+d.slice(-2)+'</span></label>')+'<b>'+list.filter(d=>wk(d)===w&&working(d)).length+'</b></div>')+'<button class=primary>Lưu lịch</button> <output>'+monthDays(m).length+' ngày</output></form>'
}
function countCalendar(f){
 for(const row of f.querySelectorAll('div'))row.lastElementChild.textContent=row.querySelectorAll(':checked').length
 f.querySelector('output').textContent=f.querySelectorAll(':checked').length+' ngày · Chưa lưu'
}
function saveCalendar(f){
 const days=Array.from(f.querySelectorAll(':checked'),x=>+x.value)
 if(!days.length){f.querySelector('output').textContent='Chọn ít nhất một ngày.';return}
 putPlan('calendar'+month,days)
 resetOverview()
 document.querySelector('form[data-key="'+month+'"] input').value=days.length
 refreshRegister()
 f.querySelector('output').textContent='✓ Đã lưu '+days.length+' ngày'
}
function allocation(d){
 return working(d)?1/monthDays(d.slice(0,7)).length:0
}
function entry(){

 return '<article><div id=register>'+costRegister().html+'</div></article><br>'+upload()+'<p class=sub id=msg>Đơn vị VND · Lưu trên trình duyệt này.</p><div class=grid>'+
 box('Lương hằng ngày',picker('date','date',date)+'<p class=tag>Kỳ CT & SV '+date.slice(0,7)+' · Kỳ TV '+period(date)+'</p>'+paySummary(date)+'<button onclick="manualPay(date)">Nhập tay lương và giờ công</button>')+
 box('Viettech theo tuần',picker('week','week',week)+form(week,['Tổng chi phí Viettech'],data[week]||[''])+'<p class=sub>Phân bổ theo lịch làm việc của tuần, kể cả tuần giao tháng.</p>')+
 box('Lịch làm việc',picker('month','month',month)+'<p class=sub>Mặc định T2–T7. Chọn các ngày làm việc để phân bổ chi phí tháng và Viettech.</p>'+calendarForm(month))+box('Thiết lập tháng · '+month,'<p class=sub>Số ngày phân bổ lấy từ lịch đã lưu.</p>'+form(month,['Số ngày làm việc để phân bổ','Chi phí cố định (đã gồm mua hàng)','Kế hoạch chi phí','Lợi nhuận kế hoạch','Lương người nước ngoài','Bảo hiểm','Chi phí suất ăn cả tháng','Lương chính thức phát sinh','Lương sinh viên phát sinh','Lương thời vụ phát sinh'],monthlyCosts(month)))+'</div>'
}

let qa=today,lossDate=today,onlyIdle=false
function stats(a,b){
let out=models.map(()=>0),scrapped=out.slice(),bad=out.slice(),loss=out.slice(),capacity=0
for(let d=a;d<=b;d=day(d,1)){
if(!working(d))continue
let f=partsOf(d),qty=calc(d,d).rev/14500
f.forEach((p,i)=>{
let n=Math.round(p*qty),z=Math.sin(index(d)*.43+i*1.6)
out[i]+=n;scrapped[i]+=Math.round(n*(.0019-.00024*i+.00055*Math.cos(index(d)*.67+i)));bad[i]+=Math.round(n*(.0037-i*.00047+z*.001));loss[i]+=Math.round(n*(.014-i*.0019+z*.004));capacity+=n/(.98-i*.021)
})}
let pct=(v,n)=>n?100*v/n:null
return {scrap:pct(sum(scrapped),sum(out)),s:scrapped.map((v,i)=>pct(v,out[i])),oq:pct(sum(bad),sum(out)),lr:pct(sum(loss),sum(out)),st:pct(sum(out),capacity),q:bad.map((v,i)=>pct(v,out[i])),l:loss.map((v,i)=>pct(v,out[i]))}}
const rate=v=>v==null?'—':dec(v)+'%',change=(v,p)=>v==null||p==null?'—':(v>p?'▲ ':v<p?'▼ ':'')+Math.abs(v-p).toLocaleString('vi-VN',{maximumFractionDigits:3})+' điểm %'
function issueDate(k,d){return '<div class=row><small>Chốt số liệu đến ngày</small><input style="width:auto" type=date value="'+d+'" max="'+today+'" onchange="if(this.value&&this.validity.valid){'+k+'=this.value;draw()}"></div><br>'}
function rateBars(d,key){
let a=stats(first(d),d)[key],b=stats(first(prior(d)),prior(d))[key],max=Math.max(...a,...b,.01)
return '<p class=sub>🔵 '+range(first(d),d)+'　🟢 '+range(first(prior(d)),prior(d))+'</p>'+each(seq(5).sort((i,j)=>a[j]-a[i]),i=>'<div class=pairbar><div class=row><b>'+models[i]+'</b><b style="color:'+(a[i]>b[i]?'#c94c41':'#09825b')+'">'+change(a[i],b[i])+'</b></div>'+each([a[i],b[i]],(v,j)=>'<div class=lane><div><div style="background:'+ink[j]+';width:'+100*v/max+'%"></div></div><b>'+rate(v)+'</b></div>')+'</div>')}
function quality(){
let d=qa,p=day(d,-1),a=stats(first(d),d).oq,b=stats(first(prior(d)),prior(d)).oq,v=stats(d,d).oq,u=stats(p,p).oq,dates=seq(+d.slice(-2)).map(i=>day(first(d),i)).filter(working),values=dates.map(x=>stats(x,x).oq)
return issueDate('qa',d)+'<div class=cards>'+each([['OQC lũy kế',a,change(a,b)+' · cùng kỳ'],['Kế hoạch OQC',monthlyGoals(d.slice(0,7))[1],'Giới hạn tối đa'],[d===today?'Hôm nay':'Ngày chọn',v,change(v,u)+' · ngày trước'],[d===today?'Hôm trước':'Ngày trước',u,short(p)]],([t,x,z])=>'<article><b>'+t+'</b><strong>'+rate(x)+'</strong><small>'+z+'</small></article>')+'</div><div class=grid>'+box('Tỷ lệ lỗi OQC theo model',rateBars(d,'q'))+box('OQC theo ngày · '+d.slice(5,7)+'/'+d.slice(0,4),'<p class=sub>Vạch chuẩn 0,3% · Màu cam khi vượt kế hoạch</p>'+(dates.length?each(dates,(x,i)=>'<div class="st oq"><b>'+short(x).slice(0,5)+'</b><div><div style="width:'+values[i]*200+'%;background:'+(values[i]>.3?ink[2]:ink[1])+'"></div></div><b>'+rate(values[i])+'</b></div>'):'Chưa có ngày làm việc'))+'</div>'+oqGap(d)+scrapPanel(d,dates)}
function balance(d){
let plus=0,minus=0,n=0,N=0,opening=17800
for(let x=first(d);x<=last(d);x=day(x,1))if(working(x)){N++;if(x<=d){n++;plus+=Math.round(730+195*Math.sin(index(x)));minus+=Math.round(820+230*Math.cos(index(x)))}}
return [opening+plus-minus,n?opening+Math.round((plus-minus)*N/n):null,plus,minus,opening]}
let lookBack=false
function unplanned(d,items){
let from=lookBack?day(prior(d),1):d,to=lookBack?d:day(d,29)
if(!lookBack){let next=day(last(d),1);to=+d.slice(-2)>+last(next).slice(-2)?last(next):day(next,+d.slice(-2)-2)}
let top=items.filter(r=>r.n>0&&!r.plans.some(p=>p>=from&&p<=to)).sort((a,b)=>b.n-a.n).slice(0,10)
return '<article id=noplan style="margin-bottom:18px"><div class=row><h2 style="margin:0">Top 10 mã Pending Loss cao nhất không có kế hoạch sản xuất</h2><div>'+each(['1 tháng tới','1 tháng qua'],(s,i)=>'<button class="'+(+lookBack===i?'primary':'')+'" onclick="lookBack=!!'+i+';draw()">'+s+'</button>')+'</div></div><p class=sub>'+range(from,to)+' · Tổng '+top.length+' mã: <b>'+fmt(sum(top.map(r=>r.n)))+' EA</b> · Không giới hạn mức 2.000 EA</p>'+(each(top,(r,i)=>'<div class=lane><span style="width:115px">'+(i+1)+'. <b>'+r.name+'</b></span><div><div style="height:15px;background:'+colors[i<3?0:1]+';width:'+100*r.n/top[0].n+'%"></div></div><b style="width:78px">'+fmt(r.n)+' EA</b></div>')||'Không có mã phù hợp')+'</article>'}
function pending(){
let d=lossDate,vals=balance(d),items=[213,182,152,104,85,67,51,40,31,22,18,14,10,7,4].map((v,i)=>{
let plans=[2,6,10].includes(i)?[day(d,i+2)]:[1,5,9].includes(i)?[day(d,-i-2)]:[]
return {name:'MAT-0'+(420+i),n:Math.floor(v*vals[0]/1000),idle:Math.max(1,85-i*10),plans,plan:plans.some(p=>p>=d)}}),codes=items.filter(x=>x.n>2000&&(!onlyIdle||(!x.plan&&x.idle>30))).sort((a,b)=>b.n-a.n).slice(0,7)
return issueDate('lossDate',d)+'<div class="cards pending">'+each(['Pending Loss hiện tại','Forecast cuối tháng','Loss phát sinh','Giảm Loss','Pending Loss đầu kỳ'],(s,i)=>'<article><b>'+s+'</b><strong>'+(vals[i]==null?'—':fmt(vals[i]))+'</strong><small>EA · '+[short(d),'Theo bình quân ngày','Từ đầu tháng','Từ đầu tháng',short(first(d))][i]+'</small></article>')+'</div>'+lossMix(vals)+unplanned(d,items)+'<p class=sub>Hiện tại = Đầu kỳ + Phát sinh − Giảm Loss · Forecast dựa trên mức thay đổi ròng mỗi ngày làm việc.</p><div class=grid>'+box('Material Loss Rate theo model',rateBars(d,'l'))+box('Top 7 mã Pending Loss > 2.000 EA','<label><input type=checkbox style="display:inline;width:auto" '+(onlyIdle?'checked':'')+' onchange="onlyIdle=this.checked;draw()"> Chỉ mã chưa có kế hoạch và ngừng sản xuất trên 30 ngày</label>'+(each(codes,x=>'<div class=pairbar><div class=row><b>'+x.name+'</b><b>'+fmt(x.n)+' EA</b></div><div class=lane><div><div style="background:#185b98;width:'+100*x.n/codes[0].n+'%"></div></div></div><small>'+x.idle+' ngày ngừng sản xuất · '+(x.plan?'Có kế hoạch':'Chưa có kế hoạch')+'</small></div>')||'Không có mã phù hợp'))+'</div>'}
let scrapModel=-1,tenure=0
function scrapPanel(d,dates){
let vals=dates.map(x=>{let r=stats(x,x);return scrapModel<0?r.scrap:r.s[scrapModel]}),w=Math.max(540,dates.length*63+50),x=i=>dates.length===1?w/2:36+i*(w-72)/(dates.length-1),y=v=>207-165*v/Math.max(.01,...vals)
let svg='<div class=scroll><svg style="width:100%;min-width:'+w+'px" viewBox="0 0 '+w+' 245">'+each(seq(5),i=>'<path d="M15 '+(207-i*41)+'H'+(w-15)+'" stroke="#e0e9f3"/>')+'<polyline fill="none" stroke="#067c70" stroke-width="3" points="'+vals.map((v,i)=>x(i)+','+y(v)).join(' ')+'"/>'+each(vals,(v,i)=>'<circle cx="'+x(i)+'" cy="'+y(v)+'" r="5" fill="#0b9672" stroke="white"/><g text-anchor="middle" font-size="13"><text x="'+x(i)+'" y="'+(y(v)-14)+'" fill="#006955" font-weight="bold">'+rate(v)+'</text><text x="'+x(i)+'" y="231" fill="#516887">'+short(dates[i]).slice(0,5)+'</text></g>')+'</svg></div>'
return '<div class=grid>'+box('Tỷ lệ Scrap theo model',rateBars(d,'s'))+box('Xu hướng Scrap theo ngày','<select aria-label="Model Scrap" onchange="scrapModel=this.selectedIndex-1;draw()">'+each(['Toàn nhà máy',...models],(m,i)=>'<option '+(i===scrapModel+1?'selected':'')+'>'+m+'</option>')+'</select><p class=sub>Scrap / sản lượng · Ngày làm việc trong tháng</p>'+(dates.length?svg:'Chưa có sản lượng'))+'</div>'}
function rearOf(vals){
let [,forecast,added,reduced,opening]=vals,rear=[0,0,Math.round(added*.59),Math.round(reduced*.54),Math.round(opening*.63)]
rear[0]=rear[4]+rear[2]-rear[3];rear[1]=Math.round(forecast*rear[0]/vals[0])
return rear}
let alertKpi=false,threshold=5
function alertPanel(a,b,c,salary){
let u=prior(a),w=prior(b),old=calc(u,w)
function costs(amounts,s,d){
let weights=[29,22,14,12,10,8,5].map((v,i)=>v*(1+.35*Math.sin(index(first(d))*.12+i)))
return [...s.map(v=>sum(s)?v*amounts[0]/sum(s):0),amounts[3],amounts[2],...weights.map(v=>v*amounts[1]/sum(weights))].map(v=>v/1e6)}
let names=alertKpi?kNames:[...wages,'Viettech','Lương người nước ngoài','Suất ăn','Bảo hiểm','Thuê xưởng','Điện nước','Thuê xe','Bảo trì','Bảo vệ','Khai báo hải quan','Cố định khác']
let numbers=(x,y)=>metrics(x,y).map(s=>Number(s.replaceAll('.','').replace(',','.').replace('%','')))
let cur=alertKpi?numbers(a,b):costs(c,salary,b),prev=alertKpi?numbers(u,w):costs(old.cost,old.salary,w)
let rows=names.map((name,i)=>({name,i,x:cur[i],y:prev[i],diff:cur[i]-prev[i],pct:prev[i]?100*(cur[i]-prev[i])/prev[i]:null})).filter(r=>Number.isFinite(r.diff)&&r.diff!==0&&(r.pct===null||Math.abs(r.pct)>threshold+1e-9))
let score=r=>alertKpi?r.pct||0:r.diff
let shown=rows.sort((a,b)=>Math.abs(score(b))-Math.abs(score(a))).slice(0,10).sort((a,b)=>score(b)-score(a)),max=Math.max(.001,...shown.map(r=>Math.abs(score(r))))
return '<article id=alerts style="margin-bottom:18px"><div class=row><b style="font-size:18px">Cảnh báo biến động · '+(alertKpi?'Chỉ số vận hành':'Chi phí')+'</b><div>'+each(['Chi phí','Chỉ số vận hành'],(t,i)=>'<button class="'+(+alertKpi===i?'primary':'')+'" onclick="alertKpi=!!'+i+';draw()">'+t+'</button>')+' <select aria-label="Ngưỡng cảnh báo" onchange="threshold=+this.value;draw()">'+each([0,5,10,20],v=>'<option value="'+v+'" '+(threshold===v?'selected':'')+'>Trên '+v+'%</option>')+'</select></div></div><p class=sub>'+range(a,b)+' so với '+range(u,w)+' · '+shown.length+'/'+rows.length+' khoản biến động · '+(alertKpi?'Độ dài theo % thay đổi · Đỏ là bất lợi':'Triệu VND · Đỏ tăng, xanh giảm · Chi tiết cố định phân bổ mô phỏng')+'</p><div class=scroll><div style="min-width:620px">'+(each(shown,r=>{
let up=r.diff>0,red=alertKpi?([1,2,5].includes(r.i)?up:!up):up,col=red?'#d83d48':'#088557',suffix=alertKpi?[' điểm %',' điểm %',' điểm %',' điểm %',' người',' EA',' EA'][r.i]:'',l=100*Math.abs(score(r))/max
return '<div class=variance title="Kỳ trước '+dec(r.y)+' → Kỳ chọn '+dec(r.x)+'"><b>'+r.name+'</b><div><div style="background:'+col+';width:'+l/2+'%;'+(up?'left':'right')+':50%"></div></div><b style="color:'+col+'">'+(up?'+':'')+dec(r.diff)+suffix+' · '+(r.pct==null?'Mới':ago(r.x,r.y))+'</b></div>'})||'<p>Không có biến động vượt ngưỡng.</p>')+'</div></div></article>'}
function lossMix(vals){
let p=prior(lossDate),old=balance(p),rear=[rearOf(vals),rearOf(old)],max=Math.max(1,...vals,...old)
return '<article class=compact><div class=row><h2>Cơ cấu Pending Loss · EA</h2><span>Trên '+short(lossDate)+'　/　Dưới '+short(p)+'</span></div><div class="lc hd"><span>Chỉ tiêu</span><span>Cơ cấu</span><span>'+dot(0)+'Rear</span><span>'+dot(1)+'Vật liệu nhỏ</span><span>Tổng</span><span>Thay đổi</span></div>'+each(['Hiện tại','Forecast tháng','Phát sinh','Giảm Loss','Đầu kỳ'],(s,i)=>{
let t=vals[i],o=old[i],d=t-o,valid=t!=null&&o!=null,color=!valid||!d?'#62758e':(d>0)===(i===3)?'#087750':'#c54043'
return '<div class=lc><b>'+s+'</b><div>'+each([t,o],(v,j)=>'<div class=track><div style="opacity:'+(j?.5:1)+';width:'+100*v/max+'%;background:linear-gradient(90deg,'+colors[0]+' '+(v?100*rear[j][i]/v:0)+'%,'+colors[1]+' 0)"></div></div>')+'</div>'+each([0,1,2],k=>'<span>'+each([t,o],(v,j)=>'<div>'+(v==null?'—':fmt([rear[j][i],v-rear[j][i],v][k]))+'</div>')+'</span>')+'<b style="color:'+color+'">'+(valid?(d>0?'+':'')+fmt(d)+'<br>'+(d?ago(t,o):'0%'):'—')+'</b></div>'})+'</article>'}
const staffNames=['Chính thức','Hướng nghiệp','Thời vụ','Thời vụ dài hạn'],active=[600,200,300,100],present=[590,195,290,95]
function people(){
let a=sum(active),p=sum(present),buckets=[[12,18,45,125,400],[10,25,70,95,0],[55,85,100,50,10],[0,0,15,60,25]],counts=tenure?buckets[tenure-1]:seq(5).map(i=>sum(buckets.map(b=>b[i])))
let bars=(names,values,max)=>each(names,(s,i)=>'<div class=pairbar><div class=row><b>'+s+'</b><b>'+fmt(values[i])+'</b></div><div class=split><div style="background:#1b598f;width:'+100*values[i]/max+'%"></div></div></div>')
return '<p class=sub>'+short(today)+' · Tỷ lệ đi làm = Working / Active</p><div class="cards staff">'+each([['Working hiện tại',fmt(p),'Người đang làm việc'],['Active hiện tại',fmt(a),'Nhân lực đang hoạt động'],['Tỷ lệ đi làm tổng',rate(100*p/a),fmt(a-p)+' người chưa đi làm']],r=>'<article><b>'+r[0]+'</b><strong>'+r[1]+'</strong><small>'+r[2]+'</small></article>')+'</div><div class=cards>'+each(staffNames,(s,i)=>'<article><b>'+s+'</b><strong>'+rate(100*present[i]/active[i])+'</strong><small>'+present[i]+' Working / '+active[i]+' Active</small><div class=split><div style="background:#5ebe81;width:'+100*present[i]/active[i]+'%"></div></div></article>')+'</div>'+shortage()+'<div class=grid>'+box('Cơ cấu nhân lực','<div class=legend><span>'+dot(0)+'Working</span><span>'+dot(1)+'Active</span> · Δ Active so với tháng trước</div>'+each(staffNames,(s,i)=>'<div class=pairbar><div class=row><b>'+s+'</b><small>'+['+12','−5','+20','+2'][i]+' người</small></div>'+each([present[i],active[i]],(v,j)=>'<div class=lane><div><div style="background:'+colors[j]+';width:'+v/6+'%"></div></div><b>'+v+'</b></div>')+'</div>'))+box('Thâm niên · Active','<select aria-label="Nhóm nhân lực" onchange="tenure=this.selectedIndex;draw()">'+each(['Tất cả nhóm',...staffNames],(n,i)=>'<option '+(i===tenure?'selected':'')+'>'+n+'</option>')+'</select>'+bars(['Dưới 7 ngày','7 ngày – dưới 1 tháng','1 – dưới 3 tháng','3 – dưới 12 tháng','Từ 1 năm'],counts,sum(counts)))+box('Chính thức mới vào',bars(['Hôm nay','Tuần này','Tháng này'],[2,6,30],30))+box('Thời vụ ngắn ngày',bars(['Hôm nay','Tuần này','Tháng này'],[7,35,140],140))+'</div>'}
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
let historyST=[],hrDate=today,actionDate=today,standardDate=first(today)
function lookup(m,d){
return historyST.filter(x=>x.m===m&&x.d<=d).sort((a,b)=>a.d.localeCompare(b.d)).at(-1)?.v??null}
function commitST(rows,d){
if(!admin)return
let edits=rows.map(([m,v])=>({m,v,d,old:lookup(m,d),at:new Date().toISOString()})).filter(x=>x.old!==x.v||!historyST.some(y=>y.m===x.m&&y.d<=d))
historyST.push(...edits);saveLocal('st',historyST);draw();$('stmsg').textContent='Đã lưu '+edits.length+' thay đổi từ '+short(d)}
async function book(input,pwd){
await excelReady()
if(!input.files[0])throw Error()
return XlsxPopulate.fromDataAsync(await input.files[0].arrayBuffer(),pwd?{password:pwd}:{})}
async function importST(){
try{
let d=$('effective').value,s=(await book($('stfile'))).sheet(0)
if(!d||s.cell('A1').value()!=='Model'||s.cell('B1').value()!=='Standard ST')throw Error()
let rows=s.usedRange().value().slice(1).filter(r=>r[0]).map(([m,v])=>[String(m).trim(),v])
if(!rows.length||new Set(rows.map(r=>r[0])).size!==rows.length||rows.some(([m,v])=>!m||!Number.isFinite(v)||v<=0))throw Error()
if(confirm('Cập nhật '+rows.length+' model từ '+short(d)+'?'))commitST(rows,d)
}catch{$('stmsg').textContent='Kiểm tra ngày, tên model và Standard ST dương trong sheet đầu.'}}
function master(){
let list=[...new Set([...realModels,...historyST.map(x=>x.m)])].sort()
return '<p id=stmsg class=sub>Phút công/EA · Lưu lịch sử trên trình duyệt này. Chỉ nhập ST đã được phê duyệt.</p><div class=grid>'+box('Danh mục ST','<label>Ngày hiệu lực<input id=effective type=date value="'+standardDate+'" onchange="if(this.value){standardDate=this.value;refreshList()}"></label><label>Excel · Model / Standard ST<input id=stfile type=file accept=".xlsx"></label><button class=primary onclick="importST()">Nhập Excel</button><hr><form onsubmit="event.preventDefault();if(effective.value&&modelKey.value.trim())commitST([[modelKey.value.trim(),+minutes.value]],effective.value)"><label>Model · chọn hoặc thêm<input required id=modelKey list=items onchange="minutes.value=lookup(this.value,effective.value)??&quot;&quot;"></label><datalist id=items>'+each(list,m=>'<option value="'+esc(m)+'">')+'</datalist><label>ST (phút/EA)<input required type=number id=minutes min=.000001 step=any></label><button class=primary>Lưu phiên bản</button></form>')+box('ST theo ngày hiệu lực','<div id=standards style="max-height:460px;overflow:auto">'+stTable(list)+'</div>')+'</div>'+box('Lịch sử cập nhật',table('Thời điểm|Model|Hiệu lực|Trước|Sau',historyST.slice().reverse().map(x=>[new Date(x.at).toLocaleString('vi-VN'),esc(x.m),short(x.d),x.old??'—',x.v])))}
function stTable(list){return table('Model|Phút/EA',list.map(m=>[esc(m),lookup(m,standardDate)??'—']))}
function refreshList(){$('standards').innerHTML=stTable([...new Set([...realModels,...historyST.map(x=>x.m)])].sort())}
let payResult=''
function paySummary(d){
 if(!data[d])return '<p class=sub>Chưa nhập Excel ngày này.</p>'
 const v=data[d],h=data['hours'+d]
 return table('Khoản mục|Số tiền (VND)',[...wages.map((label,i)=>[label,fmt(v[i])]),['Tổng lương',fmt(sum(v))]])+(h?'<p>Giờ thường '+dec(h[0])+' · OT '+dec(h[1])+'</p>':'')
}
function upload(){
 const days=Object.keys(data).filter(k=>k.startsWith(date.slice(0,7)+'-')&&k.length===10).sort()
 return box('Nhập lương & giờ công · Excel','<p class=sub>Chọn ngày trong tháng cần nhập. Đặt tên tệp hoặc sheet theo ngày.tháng, ví dụ 01.12.xlsx. Nhập mật khẩu chung trước khi chọn tệp nếu có.</p><div class=row><label>Ngày làm việc<input id=payday type=date required value="'+date+'" onchange="if(this.value){date=this.value;week=wk(date);month=date.slice(0,7);payResult=\'\';draw()}"></label><label>Mật khẩu Excel<input id=pw type=password autocomplete=off></label><label>Chọn một hoặc nhiều tệp<input id=payfile type=file multiple accept=".xlsx" onchange="loadPay(this)"></label></div><div id=result aria-live=polite class=sub>'+payResult+'</div><details><summary>'+date.slice(0,7)+' · '+days.length+' ngày đã lưu</summary>'+table('Ngày|Tổng lương (VND)|Tổng MH',days.map(d=>[short(d),fmt(sum(data[d])),data['hours'+d]?dec(sum(data['hours'+d])):'—']))+'</details>')+'<br>'
}
function fileDay(name,base){
 const m=name.match(/(?:^|[^0-9])(\d{1,2})[._-](\d{1,2})(?:[._-](\d{4}))?(?![0-9])/)
 if(!m)return null
 const d=(m[3]||base.slice(0,4))+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0')
 if(d.slice(0,7)!==base.slice(0,7)||!Number.isFinite(Date.parse(d))||day(d,0)!==d)throw Error('Ngày sai hoặc ngoài tháng đã chọn')
 return d
}
async function loadPay(input){
 const files=Array.from(input.files),base=date,pwd=$('pw').value,out=$('result')
 if(!files.length)return
 $('pw').value='';input.disabled=true;$('payday').disabled=true
 const rows=[],batch=new Map()
 for(const file of files){
 if(!input.isConnected||!authorized)return
 out.textContent='Đang đọc '+(rows.length+1)+' / '+files.length
 const row=[esc(file.name),'—',''];rows.push(row)
 let fallback=base
 try{
 fallback=fileDay(file.name.slice(0,-5),base)||base
 await excelReady()
 const b=await XlsxPopulate.fromDataAsync(await file.arrayBuffer(),pwd?{password:pwd}:{})
 const a=fileDay(file.name.slice(0,-5),base)
 const {sheet:s,i,cols}=payrollSheet(b,a||base,base)
 const z=fileDay(s.name(),base)
 if(a&&z&&a!==z)throw Error('Ngày trong tên tệp và sheet khác nhau')
 const d=a||z||(files.length===1?base:null)
 if(!d)throw Error('Thiếu ngày trong tên tệp hoặc sheet')
 fallback=d;row[1]=short(d)
 const v=sheetTotals(s,i,cols)
 if(batch.has(d)){
 batch.get(d).row[2]=row[2]='Trùng ngày trong đợt nhập · bỏ qua'
 batch.get(d).skip=true
 }else batch.set(d,{v,row})
 }catch(e){row[2]=/^(Ngày |Cần đúng|Thiếu ngày|Thiếu hoặc|Kiểm tra mã)/.test(e.message)?esc(e.message):'Không đọc được · kiểm tra tệp và mật khẩu'
 row[2]+=' <button onclick="manualPay(&quot;'+fallback+'&quot;)">Nhập tay</button>'}
 }
 if(!input.isConnected||!authorized)return
 const next={...data},saved=[]
 for(const [d,{v,row,skip}] of batch){
 if(skip)continue
 if(data[d]){
 if(JSON.stringify([...data[d],...(data['hours'+d]||[])])===JSON.stringify(v)){row[2]='Đã có · giữ nguyên';continue}
 if(!confirm('Thay lương và giờ công ngày '+short(d)+'? Tổng lương từ '+fmt(sum(data[d]))+' thành '+fmt(sum(v.slice(0,3)))+' VND.')){row[2]='Giữ dữ liệu cũ';continue}
 }
 next[d]=v.slice(0,3);next['hours'+d]=v.slice(3)
 row[2]='Đã lưu · '+fmt(sum(next[d]))+' VND';saved.push(d)
 }
 if(saved.length){
 try{saveLocal('cost',next)}catch{out.textContent='Chưa lưu được dữ liệu';input.disabled=false;$('payday').disabled=false;input.value='';return}
 data=next;date=saved.sort().at(-1);week=wk(date);month=date.slice(0,7);resetOverview()
 }
 payResult='<b>Đã lưu '+saved.length+' / '+files.length+' tệp</b>'+table('Tệp|Ngày|Kết quả',rows)
 draw();$("result").scrollIntoView({block:"center"})
}
function payrollSheet(book,expected,base){
 const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/đ/g,'d').replace(/[^a-z0-9]/g,'')
 const fields=[
 ['manv','manhanvien','macbnv','employeeid','employeecode','msnv','id'],
 ['nhom','nhomnv','nhomnhanvien','nhomlaodong'],
 ['tonggiokhongot','tonggiokhongtangca','tonggiothuong','giokhongot','tonggiokhongtc'],
 ['tonggioot','tonggiotangca','tonggiotc','tongot'],
 ['tongchiphi','tongchiphivnd','tongchiphivndngay','tongchiphingay']
 ]
 const choices=[]
 let best=0,missing=''
 for(const sheet of book.sheets()){
 for(let i=1;i<=30;i++){
 const r=sheet._rows[i]
 if(!r)continue
 const cols=fields.map(()=>[])
 for(let c=1;c<=80;c++){
 const key=norm(r.cell(c).value())
 fields.forEach((names,j)=>{if(names.includes(key))cols[j].push(c)})
 }
 const score=cols.filter(a=>a.length===1).length
 if(score>best){best=score;missing=['Mã NV','Nhóm','Giờ không OT','Giờ OT','Tổng chi phí'].filter((_,j)=>cols[j].length!==1).join(', ')}
 if(score===5){choices.push({sheet,i,cols:cols.flat()});break}
 }
 }
 if(!choices.length)throw Error('Thiếu hoặc trùng tiêu đề · '+(missing||'Kiểm tra hàng tiêu đề lương'))
 if(choices.length===1)return choices[0]
 const matches=choices.filter(({sheet})=>{try{return fileDay(sheet.name(),base)===expected}catch{return false}})
 if(matches.length!==1)throw Error('Cần đúng một sheet lương khớp ngày trong tên tệp')
 return matches[0]
}
function sheetTotals(s,header,[idCol,groupCol,regular,ot,cost]){
let ids=new Set(),v=[0,0,0,0,0]
s._rows.forEach((row,i)=>{
if(!row||i<=header)return
let get=c=>row.cell(c).value(),id=get(idCol),g=String(get(groupCol)||'').trim().toLowerCase()
if(!id&&!g)return
if(!id||!g||ids.has(String(id)))throw Error('Kiểm tra mã nhân viên, nhóm và giờ công và tổng chi phí')
ids.add(String(id))
let nums=[get(cost),get(regular),get(ot)]
if(!nums.every(x=>Number.isFinite(x)&&x>=0))throw Error('Kiểm tra mã nhân viên, nhóm và giờ công và tổng chi phí')
v[g==='chính thức'?0:g==='sinh viên'?1:2]+=nums[0];v[3]+=nums[1];v[4]+=nums[2]})
if(!ids.size)throw Error('Kiểm tra mã nhân viên, nhóm và giờ công và tổng chi phí')
return v
}
function labor(d){
let qty=x=>x===today?progress(x,(Date.now()-3600000-Date.parse(today))/3600000,0,0):Math.round(calc(x,x).rev/14500)
let n=qty(d),prev=qty(day(d,-1)),h=data['hours'+d]||[8200,Math.round(950+430*Math.sin(index(d)))],total=sum(h),std=sum(models.map((m,i)=>progress(d,d===today?(Date.now()-3600000-Date.parse(today))/3600000:24,i+1,0)*(lookup(m,d)??[3,6,3.5,6.2,3.1][i])))/60
return {d,n,h,total,std,mh:total?100*std/total:null,ot:total?100*h[1]/total:null,growth:prev?100*(n-prev)/prev:null,w:n?(sum(calc(d,d).salary)+calc(d,d).cost[2])/n:null,price:n?(d===today?14500:calc(d,d).rev/n):null}}
function mhCharts(a,b,actualRows){
let list=actualRows||seq(index(b)-index(a)+1).map(i=>day(a,i)).filter(d=>working(d)||data['hours'+d]).map(labor)
if(!list.length&&!actualRows)return box('Hiệu suất MH','Chưa có ngày làm việc')
let panel=(name,keys,labels,percent=true)=>{
if(actualRows&&!list.some(r=>keys.some(k=>Number.isFinite(r[k])))){
 const prompt=keys[0]==='mh'?'Cần giờ công và định mức ST của từng model.':keys[0]==='w'?'Cần lương hoặc doanh thu và sản lượng theo ngày.':'Cần giờ OT hoặc sản lượng hai ngày liên tiếp.'
 return box(name,'<p class=sub>'+(snapshot.loading?'Đang đọc số liệu theo ngày…':prompt)+'</p>'+(admin&&keys[0]==='mh'?'<button onclick="go(7)">ST model</button>':''))
}
let values=list.flatMap(r=>keys.map(k=>r[k])).filter(Number.isFinite),max=Math.max(1,...values),min=Math.min(0,...values),height=135/(max-min),zero=178+min*height,w=Math.max(420,list.length*85)
return box(name,'<div class=legend>'+each(labels,(x,i)=>'<span>'+dot(i)+x+'</span>')+'</div><div class="scroll mhscroll"><svg width="'+w+'" height="218" style="display:block;min-width:100%" viewBox="0 0 '+w+' 218"><path stroke="#bbcbdc" d="M0 '+zero+'H'+w+'"/>'+each(list,(r,i)=>{
let cx=(i+.5)*w/list.length
return '<g text-anchor="middle" font-size="11"><title>'+short(r.d)+' · '+(r.std==null?'—':dec(r.std))+' giờ chuẩn / '+(r.total==null?'—':dec(r.total))+' MH · OT '+(r.h?dec(r.h[1]):'—')+'h</title>'+each(keys,(k,j)=>{
let v=r[k],x=cx+(j-(keys.length-1)/2)*40,y=zero-(v||0)*height
return '<rect rx="3" fill="'+colors[j]+'" x="'+(x-13)+'" y="'+Math.min(y,zero)+'" width="26" height="'+Math.abs(y-zero)+'"/><text x="'+x+'" y="'+(v<0?y+13:y-6)+'" fill="#14365b">'+(v==null?'—':percent?dec(Math.round(v*10)/10)+'%':fmt(v))+'</text>'})+'<text x="'+cx+'" y="210">'+short(r.d).slice(0,5)+'</text></g>'})+'</svg></div>')}
let lastRow=list.at(-1),m=sum(list.map(r=>r.total)),t=list.every(r=>r.std!=null&&r.total!=null)?sum(list.map(r=>r.std)):null
return panel('Hiệu suất MH · '+(m&&t!=null?rate(100*t/m):'—'),['mh'],['Σ (EA × ST phút) ÷ 60 ÷ tổng MH','Giờ nhập Excel: '+list.filter(r=>data['hours'+r.d]).length+'/'+list.length+' ngày'])+'</div><div class="grid labor">'+panel('Chi phí lương và giá bán · VND/EA',['w','price'],['Chi phí lương','Giá bán bình quân'],false)+panel('Tỷ lệ OT vs Tăng trưởng sản lượng',['ot','growth'],['OT / (M + R)','Tăng trưởng sản lượng'])}
const warn='<span class=blink title="Chênh lệch lớn so với hôm trước">⚠</span> '
function departments(d){
let goal=[760,180,110,85,65],gap=[15,6,4,3,2],z=Math.round(5*Math.sin(index(d)))
return ['Sản xuất','Chất lượng','Kho vật tư','Thiết bị','Kỹ thuật'].map((s,i)=>[s,goal[i],working(d)?goal[i]-gap[i]+(d===today?0:Math.round(z/(i+1))):null])}
let hrDept=0
function gapTrend(d){
let ds=seq(+d.slice(-2)).map(i=>day(first(d),i)).filter(working),names=['Toàn nhà máy',...departments(d).map(x=>x[0])]
return '<select aria-label="Bộ phận" onchange="hrDept=this.selectedIndex;draw()">'+each(names,(n,i)=>'<option '+(i===hrDept?'selected':'')+'>'+n+'</option>')+'</select><p class=sub>Số người thiếu mỗi ngày · '+names[hrDept]+'</p><div class=scroll><div style="display:flex;align-items:end;height:137px;gap:8px">'+each(ds,x=>{
let rows=departments(x),n=sum(rows.map((r,i)=>hrDept&&hrDept!==i+1?0:Math.max(0,r[1]-r[2])))
return '<div style="flex:1;min-width:36px;text-align:center;font-size:12px">'+n+'<div style="margin:6px auto;border-radius:4px 4px 0 0;width:65%;background:#df7939;height:'+n*(hrDept?4:2)+'px"></div>'+short(x).slice(0,5)+'</div>'})+'</div></div>'}
function shortage(){
let r=departments(hrDate)
return box('Thiếu hụt nhân lực theo ngày',issueDate('hrDate',hrDate)+gapTrend(hrDate)+'<p class=sub>Working / Định biên · '+(r[0][2]==null?'Ngày nghỉ':'Thiếu '+sum(r.map(x=>Math.max(0,x[1]-x[2])))+' người')+'</p>'+each(r,([s,g,v])=>'<div class=pairbar><div class=row><b>'+s+'</b><span>'+(v==null?'—':v+' / '+g+' · Thiếu '+Math.max(0,g-v))+'</span></div><div class=split style="background:#ffd3cb"><div style="background:#225c99;width:'+100*v/g+'%"></div></div></div>'))+'<br>'}
function shifts(d){
let prev=day(d,-1),h=d===today?(Date.now()-3600000-Date.parse(d))/3600000:24
function value(x,t,i,type){
if(!working(x))return null
let base=stats(x,x).oq
return Math.max(0,base*(1+.42*Math.sin(index(x)*1.7+i*2+type+t)))}
return [seq(Math.ceil(h)).map(i=>[timeAt(i)+'–'+timeAt(Math.min(i+1,h)),value(d,i,0,0),value(prev,i,0,0)]),models.map((m,i)=>[m,stats(d,d).q[i],stats(prev,prev).q[i]]),lines.map((s,i)=>[s,value(d,0,i,2),value(prev,0,i,2)])]}
function oqGap(d){
return '<div class=grid>'+each(shifts(d),(r,i)=>box(['OQC theo giờ','OQC theo model','OQC theo line'][i],'<p class=sub>Ngày chọn / hôm trước · ⚠ tăng từ 0,05 điểm %</p><div style="max-height:340px;overflow:auto">'+each(r,([s,v,p])=>'<div class=pairbar><div class=row><b>'+(v!=null&&p!=null&&v-p>=.05?warn:'')+s+'</b><span>'+rate(v)+' / '+rate(p)+'</span></div>'+each([v,p],(x,j)=>'<div class=split><div style="width:'+Math.min(100,x*125)+'%;background:'+colors[j]+'"></div></div>')+'</div>')+'</div>'))+'</div>'}
function lineST(d){return lines.map((l,i)=>[l,working(d)?[97,84,94][i]+2*Math.sin(index(d)+i):null])}
let severity=0
function actions(){
let d=actionDate,bal=balance(d),st=stats(d,d),groups=[[],[],[],[]],h=d===today?Math.min(24,Math.max(0,(Date.now()-3600000-Date.parse(d))/3600000)):24
const add=(k,name,value,high,score=0)=>groups[k].push({name,value,high,score})
if(working(d)){
models.map((m,i)=>{
let v=98-i*2.1,cur=progress(d,h,i+1,0),prev=progress(day(d,-1),h,i+1,0),gap=prev?(prev-cur)/prev*100:null
if(v<targetST()||gap>=10)add(0,m,'ST '+rate(v)+' · '+(prev?ago(cur,prev)+' ('+(cur>prev?'+':'')+fmt(cur-prev)+' EA)':'Chưa có kỳ so sánh'),v<targetST()-5||gap>=20,Math.max((targetST()-v)/5,(gap||0)/20))
})
groups[0].sort((a,b)=>b.score-a.score).splice(3)
for(let [l,v] of lineST(d))if(v!=null&&v<targetST())add(1,l+' · ST',rate(v)+' / '+rate(targetST()),v<targetST()-5)
for(let [l,v] of shifts(d)[2])if(v>.3)add(1,l+' · OQC',rate(v)+' / ≤ 0,3%',v>.4)
for(let [s,g,v] of departments(d))if(v!=null&&v<g)add(2,s,v+' / '+g+' · Thiếu '+(g-v),(g-v)/g>.03,g-v)
let plus=bal[2]-(first(d)===d?0:balance(day(d,-1))[2])
models.forEach((m,i)=>{let n=Math.round(plus*partsOf(d)[i]);if(n>150||st.l[i]>1)add(3,m,'+'+fmt(n)+' EA · Loss '+rate(st.l[i]),n>250||st.l[i]>1.5,n)})
let a=labor(d);if(a.ot!=null&&a.growth!=null&&a.ot>a.growth)add(1,'OT · HR','OT '+rate(a.ot)+' · SL '+rate(a.growth),false)}
if(bal[0]>10000)add(3,'Pending Loss',fmt(bal[0])+' / 10.000 EA',bal[0]>15000,1e6)
let all=groups.flat(),count=all.filter(x=>x.high).length
return '<section class=action><div class=row><div class=legend>'+each(['Tất cả · '+all.length,'Cao · '+count,'Theo dõi · '+(all.length-count)],(s,i)=>'<button class="'+(severity===i?'primary':'')+'" onclick="severity='+i+';draw()">'+s+'</button>')+'</div><input aria-label="Ngày cảnh báo" style="width:auto" type=date value="'+d+'" max="'+today+'" onchange="if(this.value&&this.validity.valid){actionDate=this.value;draw()}"></div><div class=grid>'+each(groups,(g,i)=>{
let list=g.filter(x=>!severity||x.high===(severity===1)).sort((a,b)=>b.high-a.high||b.score-a.score)
return box(['Top 3 model cần chú ý','Hiệu suất line & OQC','Thiếu hụt nhân lực','Pending Loss & vật liệu'][i],'<small>'+['Production · ST tháng và Δ sản lượng đến '+timeAt(h)+' so với hôm trước','LOB / QC · ST ≥ '+rate(targetST())+' · OQC ≤ 0,3%','HR / Bộ phận · Working / Định biên','MM / QC · Phát sinh > 150 EA hoặc Loss > 1%'][i]+'</small>'+(each(list,x=>'<div class=signal><b>'+x.name+'</b><span>'+x.value+'</span><b class="'+(x.high?'urgent':'watch')+'">'+(x.high?'Cao':'Theo dõi')+'</b></div>')||'<p class=sub>'+(!working(d)&&i!==3?'Ngày nghỉ':'Không có cảnh báo phù hợp')+'</p>'))})+'</div><small>Ngưỡng thử nghiệm · Top 3 xét ST dưới '+rate(targetST())+' hoặc sản lượng giảm từ 10%. Mức cao khi ST dưới '+rate(targetST()-5)+' hoặc sản lượng giảm từ 20%.</small></section>'}
let focusPanel=-1,originY=0,ownFull=false
const toggleBar=document.createElement('button')
toggleBar.id='toggleBar'
document.querySelector('aside').insertBefore(toggleBar,$('nav'))
function sidebar(s){
 document.body.classList.toggle('mini',s)
 toggleBar.title=s?'Mở rộng menu':'Thu gọn menu'
 toggleBar.setAttribute('aria-label',toggleBar.title)
 toggleBar.setAttribute('aria-expanded',String(!s))
 toggleBar.innerHTML='<svg width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.8"><rect x="2" y="4" width="20" height="16" rx="3"/><path d="M9 4v16 '+(s?'M14 9l3 3-3 3':'M17 9l-3 3 3 3')+'"/></svg>'
 localStorage.ilsMini=s?'1':'0'
}
sidebar(localStorage.ilsMini==='1')
toggleBar.onclick=()=>sidebar(!document.body.classList.contains('mini'))
function decorate(){
 document.querySelectorAll('#nav button').forEach((b,i)=>{b.title=b.textContent;b.setAttribute('aria-label',b.title)})
 document.querySelectorAll('#app article').forEach((el,i)=>{
 let b=el.querySelector(':scope > .zoomBtn')||document.createElement('button'),big=focusPanel===i
 el.classList.toggle('enlarged',big)
 b.className='zoomBtn';b.type='button';b.title=big?'Thu nhỏ (Esc)':'Toàn màn hình';b.setAttribute('aria-label',b.title)
 b.innerHTML='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="'+(big?'M3 9h6V3M15 3v6h6M21 15h-6v6M9 21v-6H3':'M9 3H3v6M21 9V3h-6M3 15v6h6M15 21h6v-6')+'"/></svg>'
 b.onclick=()=>{if(big)return leavePanel();originY=scrollY;focusPanel=i;document.body.classList.add('focused');decorate();el.scrollTop=0;b.focus({preventScroll:true});if(!document.fullscreenElement&&document.documentElement.requestFullscreen){ownFull=true;document.documentElement.requestFullscreen().catch(()=>ownFull=false)}}
 if(!b.parentNode)el.append(b)
 })
}
function leavePanel(){
 if(focusPanel<0)return
 focusPanel=-1;document.body.classList.remove('focused');decorate()
 if(ownFull&&document.fullscreenElement)document.exitFullscreen()
 ownFull=false;scrollTo(0,originY)
}
document.onfullscreenchange=()=>{if(!document.fullscreenElement){if(focusPanel>=0)leavePanel();else if(!$('screen').hidden)stopTV()}}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('pop').open)leavePanel()})

// The approved layout is shared by the live dashboard and the explicitly marked simulator.
let authorized=false, sample=false, realModels=[], userKey='', api, showProduction, sameHourGrowth, targetST=()=>65
const routes=['overview','simulation','top','quality','pending','people','costs','standards','action']
const isSample=()=>([0,2,8].includes(page)&&sample)
function readLocal(key,fallback){
 try{
 const value=JSON.parse(localStorage.getItem(userKey+key))
 if(key==='cost'&&value&&Object.values(value).every(a=>Array.isArray(a)&&a.every(Number.isFinite)))return value
 if(key==='st'&&Array.isArray(value)&&value.every(r=>typeof r.m==='string'&&/^20\d\d-\d\d-\d\d$/.test(r.d)&&Number.isFinite(r.v)&&(r.old==null||Number.isFinite(r.old))))return value
 }catch{}
 return fallback
}
function saveLocal(key,value){
 if(!authorized||!admin)throw Error('admin')
 try{localStorage.setItem(userKey+key,JSON.stringify(value))}
 catch{alert('Không lưu được trên trình duyệt này.');throw Error('storage')}
}
let excel
function excelReady(){
 return excel??=new Promise((resolve,reject)=>{
 const tag=document.createElement('script')
 tag.src='./excel.js?v=9';tag.onload=resolve;tag.onerror=()=>{excel=null;reject(Error('Excel'))}
 document.head.append(tag)
 })
}
function go(i){
 if(i===1){ledger=null;simMode=mode===1?'forecast':'actual'}
 if(i===7){adminTab=2;i=6}
 if(i===6&&!admin)return
 if(!authorized)return
 if(focusPanel>=0)leavePanel()
 if([6,7].includes(page))resetOverview()
 sample=false;page=i
 if(i===0&&[1,2].includes(mode))mode=0
 const dest=i===6?'admin':routes[i];if(location.hash!=='#'+dest)history.pushState({},'','#'+dest)
 draw();scrollTo(0,0)
}
function route(){
 if(!authorized)return
 if([6,7].includes(page))resetOverview()
 const hash=location.hash.slice(1)
 const i=hash==='admin'?6:routes.indexOf(hash)
 page=i>=0?i:['hour','models','lines','mix','month','st'].includes(hash)?2:0
 if(page===7){page=6;adminTab=2}
 if(page===6&&!admin)page=0
 sample=false;draw()
}
window.addEventListener('hashchange',route)
window.lockDashboard=()=>{
 operationsLive=false;operationsDay=null;availableReports=[]
 authorized=false;admin=false;adminTab=0;lineDate=""
 document.body.classList.add('locked')
 if(!$('screen').hidden)stopTV()
 if($('pop').open)$('pop').close()
 $('screen').replaceChildren();$('pop').replaceChildren();$('app').replaceChildren()
 $('live').hidden=false
 $('live').shadowRoot.getElementById('filters').hidden=true
 $('crumb').textContent='Executive Dashboard'
 planMonth='';data={};historyST=[];payResult='';realModels=[];daysView=[];datesView=[];window.parts=window.sal=window.oldData=null;userKey='';resetOverview()
}
window.openDashboard=(id,read,loaded,show,target,growth,canEdit)=>{
 if(!id)throw Error('account')
 api=read;showProduction=show;targetST=target;sameHourGrowth=growth
 if(authorized&&userKey!=='ils.executive.'+id+'.')window.lockDashboard()
 availableReports=Array.isArray(loaded.operationsReports)?loaded.operationsReports:[]
 admin=canEdit===true
 if(page===6&&!admin){page=0;draw()}
 const firstOpen=!authorized
 if(firstOpen){
 userKey='ils.executive.'+id+'.'
 data=readLocal('cost',{});historyST=readLocal('st',[])
 }
 authorized=true
 document.body.classList.remove('locked')
 realModels=[...new Set(loaded.rows.map(x=>x.model).filter(Boolean))]
 resetOverview()
 if(firstOpen)route()
 else if(page===2||page===8)show(page===2?'production':'action')
 else if(page===0)draw()
}
let operationsLive=false,operationsDay=null,availableReports=[]
const reportNames=['quality','pending','manpower']
const hasReport=i=>availableReports.includes(reportNames[i])
function drawSection(){
 if([3,4,5].includes(page)&&!hasReport(page-3))operationsLive=false
 const liveArea=(page===2||page===8)&&!sample
 $('live').hidden=!liveArea
 const sim=isSample()
 $('source').classList.toggle('simulation',sim)
 $('source').textContent=sim?'Mô phỏng · Số liệu mẫu':[3,4,5].includes(page)&&operationsLive?'NextERP · Thử nghiệm':[3,4,5].includes(page)?'Dữ liệu nhập trên trình duyệt':[6,7].includes(page)?'Lưu trên trình duyệt':page===0&&mode===2?'Thiết lập tháng':page===0?'':page===1&&simMode==='forecast'?'Forecast':'NextERP'
 $('source').style.display=$('source').textContent?'':'none'
 const toggle=[0,8].includes(page)?'<div id=switches>'+(page===0&&!sim?'<button onclick="resetOverview();draw()">Cập nhật</button>':'')+'<button onclick="sample='+(!sim)+';if(mode===1||mode===2)mode=0;draw()">'+(sim?'Xem dữ liệu thực':'Xem mô phỏng')+'</button></div>':''
 const sourceToggle=[3,4,5].includes(page)&&hasReport(page-3)?'<div class="operationsSources" role="group" aria-label="Nguồn dữ liệu"><button onclick="operationsLive=false;draw()" aria-pressed="'+!operationsLive+'">Nhập trên trình duyệt</button><button onclick="operationsLive=true;draw()" aria-pressed="'+operationsLive+'">NextERP · Thử nghiệm</button></div>':''
 const head='<div class=row><h1>'+['Tổng quan điều hành',...names.slice(1)][page]+'</h1>'+toggle+'</div>'+sourceToggle
 const liveOperations=[3,4,5].includes(page)&&operationsLive
 $('app').innerHTML=head+(liveOperations?'<div id=operationsLiveReport></div>':liveArea?'':[overview,report,production,...[0,1,2].map(i=>()=>operations.view(i)),adminPage,adminPage,actions][page]())
 if(liveOperations)window.mountOperationsLive($('operationsLiveReport'),reportNames[page-3],api,operationsDay||today,{
  today,onDate:day=>{operationsDay=day},qualityGoal:day=>monthlyGoals(day.slice(0,7))[1]
 })
 if(liveArea)showProduction(page===2?'production':'action')
}

let snapshot=null, revision=0
function resetOverview(){revision++;snapshot=null;ledger=null}
function selected(){
 const a=[first(today),first(today),first(today),today,day(today,-1),start][mode]
 const b=[today,last(today),last(today),today,day(today,-1),end][mode]
 const w=a===b?day(a,-1):prior(b)
 return {a,b,u:a===b?w:first(a)===a?first(w):prior(a),w}
}
function periodTabs(){
 const row='<div id=tabs>'+each(tabs,(t,i)=>'<button class="'+(i===mode?'primary':'')+'" onclick="mode='+i+';if(mode===1||mode===2)sample=false;draw()">'+t+'</button>')+'</div>'
 return row+(mode!==5?'':'<form class=row onsubmit="event.preventDefault();applyRange(this)"><label>Từ ngày<input type=date name=from min="2020-01-01" max="'+today+'" required value="'+start+'"></label><label>Đến ngày<input type=date name=until min="2020-01-01" max="'+today+'" required value="'+end+'"></label><button class=primary>Áp dụng</button></form>')
}
function applyRange(f){
 const a=f.elements.from.value,b=f.elements.until.value
 if(a>b||index(b)-index(a)>=62){alert('Chọn khoảng ngày hợp lệ, tối đa 62 ngày.');return}
 start=a;end=b;draw()
}
function dates(a,b){return seq(index(b)-index(a)+1).map(i=>day(a,i))}
async function reportRange(a,b,id){
 const reports=[],rangeDays=dates(a,b)
 const monthly=a===first(b)&&a!==b
 const slots=monthly?[b]:rangeDays
 for(const d of slots){
 if(id!==revision)return null
 const {revenue}=await api(d,true,{report:'revenue',period:monthly?'month':'day'})
 if(!Number.isFinite(revenue.amount))throw Error('revenue')
 reports.push({d,...revenue})
 }
 const amounts=new Map(),daily=[]
 for(const r of reports){
 for(const m of r.models)amounts.set(m.model,(amounts.get(m.model)||0)+m.output*1e6)
 if(monthly)daily.push(...r.daily)
 else daily.push({date:r.d,amount:r.amount})
 }
 return {amount:sum(reports.map(r=>r.amount)),qty:sum(reports.map(r=>r.qty)),missing:sum(reports.map(r=>r.missing||0)),amounts,daily}
}
async function ensureOverview(){
 if(!authorized||sample||[1,2].includes(mode))return
 if(mode===5&&(index(end)-index(start)>=62||end>today)){start=first(today);end=today}
 const {a,b,u,w}=selected()
 const key=[a,b,u,w].join()
 if(snapshot?.key===key)return
 const id=++revision
 snapshot={key,loading:true,days:new Map()}
 const get=async(d,month=false)=>api(d,true,month?{period:'month'}:null).catch(()=>null)
 const mtd=first(b)===a
 const [cur,old,month,lastDay]=await Promise.all([
 reportRange(a,b,id).catch(()=>null),reportRange(u,w,id).catch(()=>null),
 get(b,true),get(b)])
 if(!authorized||id!==revision)return
 snapshot={key,cur,old,month:month?.kpi,period:mtd?month?.kpi:lastDay?.kpi,ready:true,loading:true,days:new Map()}
 if(lastDay)snapshot.days.set(b,lastDay)
 const priorDay=day(b,-1)
 const checkLines=get(priorDay).then(async prior=>{
 if(id!==revision)return
 if(prior)snapshot.days.set(priorDay,prior)
 const alerts=await lineGaps(lastDay,prior,id).catch(()=>[])
 if(id!==revision)return
 snapshot.lineAlerts=alerts
 if(page===0&&mode!==2&&!sample&&focusPanel<0&&!$('pop').open&&!document.activeElement.matches('#app form input'))draw()
 })
 if(page===0&&mode!==2&&!sample&&!$('pop').open&&focusPanel<0&&!document.activeElement.matches('#app form input'))draw()
 if(!$('screen').hidden)showTV()
 const days=dates(day(a,-1),b).filter(d=>d!==priorDay)
 for(const d of days){
 if(id!==revision||!authorized)return
 if(snapshot.days.has(d))continue
 const result=await api(d).catch(()=>null)
 if(id!==revision)return
 if(result)snapshot.days.set(d,result)
 }
 await checkLines
 if(id!==revision)return
 snapshot.loading=false
 if(!snapshot.period&&a!==b&&dates(a,b).every(d=>snapshot.days.has(d))){
 snapshot.period={output:sum(dates(a,b).map(d=>snapshot.days.get(d).kpi?.output||0))}
 }
 if(page===0&&mode!==2&&!sample&&focusPanel<0&&!$('pop').open&&!document.activeElement.matches('#app form input'))draw()
}
// Never use a sample payroll, price, or budget to calculate a live result.
function projectDays(a,b,weeks,outputs){
 const available=weeks.filter(w=>w?.days.some(x=>Number.isFinite(x.qty)))
 const cells=available.flatMap(w=>w.days.map(x=>({...x,draft:w.draft})))
 const refs=Object.keys(outputs).filter(d=>outputs[d]>0&&data[d]?.every(Number.isFinite)).sort()
 return dates(a,b).map(d=>{
 const distance=x=>Math.abs(index(d)-index(x.day))
 const source=cells.filter(x=>distance(x)%7===0).sort((x,y)=>distance(x)-distance(y)||x.day.localeCompare(y.day))[0]
 const qty=source?(source.qty??0):null
 const candidate=refs.filter(x=>x<d).at(-1)
 const ref=Object.keys(outputs).some(x=>x<d&&(!candidate||x>candidate)&&outputs[x]===null)?null:candidate
 const base=data[d]??(qty===0?[0,0,0]:qty>0&&ref?data[ref].map(v=>Math.round(v*qty/outputs[ref])):null)
 return {d,source,qty,base,ref:data[d]?d:qty?ref:null}
 })
}
async function fetchForecast(a,b,valid){ const ds=dates(a,b)
 // Seven-day strides plus the final day cover both partial weeks regardless of ERP week boundaries.
 const probes=[...new Set([...ds.filter((_,i)=>i%7===0),b])]
 const getWeek=async d=>(await api(d,true,{report:'forecast'})).forecast
 const [weeks,report]=await Promise.all([Promise.all(probes.map(getWeek)),api(b<today?b:today,true,{report:'revenue',period:'month'}).catch(()=>null)])
 if(!valid())return
 if(!weeks.some(w=>w?.days.some(x=>Number.isFinite(x.qty)))){
 for(let i=1;i<=4;i++){
 const priorWeek=await getWeek(day(a,-7*i))
 if(!valid())return
 if(priorWeek?.days.some(x=>Number.isFinite(x.qty))){weeks.push(priorWeek);break}
 }
 }
 const outputs={}
 const paidDays=Object.keys(data).filter(d=>/^\d{4}-\d\d-\d\d$/.test(d)&&d<=today).sort().reverse()
 const needed=new Set(ds.filter(d=>!data[d]).map(d=>paidDays.find(x=>x<d)).filter(Boolean))
 for(const start of needed){
 for(const d of paidDays.filter(x=>x<=start)){
 if(!valid())return
 if(!(d in outputs)){
 const daily=await api(d,true,{report:'revenue',period:'day'}).catch(()=>null)
 outputs[d]=daily?.revenue?.qty
 if(!Number.isFinite(outputs[d]))outputs[d]=null
 }
 if(outputs[d]===null)break
 if(outputs[d]>0)break
 }
 }
 if(!valid())return
 const r=report?.revenue
 return {weeks,outputs,price:r?.qty>0&&!r.missing&&Number.isFinite(r.amount)?r.amount/r.qty:null}
}
async function loadForecast(a,b){
 const id=++revision
 snapshot={key:'fc'+today,days:new Map(),loading:true}
 try{
 const fc=await fetchForecast(a,b,()=>id===revision)
 if(id===revision)snapshot.fc=fc
 }catch{if(id===revision)snapshot.error=true}
 if(id!==revision)return
 snapshot.loading=false
 if(page===0&&mode===1&&!sample)draw()
 if(!$('screen').hidden)showTV()
}
function forecastOverview(){
 const {a,b}=selected()
 data=readLocal('cost',data)
 if(snapshot?.key!=='fc'+today)loadForecast(a,b)
 const fc=snapshot.fc
 const rows=fc?projectDays(a,b,fc.weeks,fc.outputs):[]
 const bases=new Map(rows.map(r=>[r.d,r.base]))
 const costs=costsFor(a,b,bases)
 snapshot.projected=costs
 const qty=rows.length&&rows.every(r=>r.qty!=null)?sum(rows.map(r=>r.qty)):null
 const adj=revenueFor(a,b,qty!=null&&fc.price!=null?Math.round(qty*fc.price):null),rev=adj.total
 const cost=qty==null?null:costs.total
 const profit=cost!=null&&rev!=null&&!costs.missing?rev-cost:null
 const notes=[qty==null?'Chờ sản lượng':fmt(qty)+' EA · NextERP',costs.missing?'Chưa đủ chi phí':'Gồm lương dự báo','Sau chi phí','Trên doanh thu']
 const amounts=[rev,cost,profit,profit!=null&&rev?profit/rev*100:null]
 let html=periodTabs()+'<p class=sub>'+range(a,b)+'　·　Sales Forecast · VND</p>'
 html+='<div class=cards>'+each(['Doanh thu','Chi phí','Lợi nhuận','Biên lợi nhuận'],(t,i)=>'<article><b>'+t+'</b><strong>'+(amounts[i]==null?'—':i===3?rate(amounts[i]):money(amounts[i]))+'</strong><small>'+notes[i]+'</small></article>')+'</div>'
 const status=snapshot.loading?'Đang tải dự báo NextERP…':snapshot.error?'Không tải được dữ liệu NextERP. Bấm Cập nhật để thử lại.':qty==null?'Không tìm thấy tuần dự báo trong tháng và 4 tuần trước.':null
 if(status)return html+'<div class="grid ops">'+box('Sales Forecast',status)+'</div>'
 const info=fc.price==null?'Chưa đủ đơn giá GMES':('Đơn giá bình quân GMES từ '+short(a)+' đến '+short(today)+' · '+fmt(fc.price)+' VND/EA')
 const costsInfo=costs.missing?'<p>Chưa đủ dữ liệu · '+costs.gaps.map(esc).join(' · ')+'</p>':''
 html+='<div class=grid>'+box('Doanh thu dự báo',info+'<p>Tuần thiếu dùng cùng thứ của tuần gần nhất. Ô trống trong tuần có dữ liệu tính 0 EA.</p>')+box('Chi phí dự báo',costsInfo+(cost==null?'Chưa nhập chi phí':costChart(costs.cost,[],rev)))+'</div>'
 return html
}
function costsFor(a,b,bases=null){
 const salary=[0,0,0,0,0],cost=[0,0,0,0]
 const gaps=new Set()
 let recorded=false
 for(const d of dates(a,b)){
 const m=d.slice(0,7),plan=monthlyCosts(m),agency=data[wk(d)]?.[0],base=bases?bases.get(d):data[d]
 const other=data['meal'+d]?.[0]??data['other'+d]?.[1],work=working(d)
 const active=work||(bases&&!base)||snapshot?.days?.get(d)?.kpi?.output||snapshot?.cur?.daily?.some(x=>x.date===d&&x.amount)
 if(active&&![0,1,2].every(i=>Number.isFinite(base?.[i])))gaps.add('Lương '+short(d))
 const value=x=>{if(!Number.isFinite(x))return 0;recorded=true;return x}
 const schedule=monthDays(m)
 paid(d,[0,1,2].map(i=>value(base?.[i]))).forEach((x,i)=>{salary[i]+=x;if(x)recorded=true})
 if(work){
 if(!Number.isFinite(agency))gaps.add('Viettech '+wk(d))
 salary[3]+=distributed(value(agency),d,weekDays(d))
 const monthly=(i,label)=>{
 if(!Number.isFinite(plan[i]))gaps.add(label+' '+m)
 return distributed(value(plan[i]),d,schedule)
 }
 salary[4]+=monthly(4,'Lương nước ngoài')
 cost[1]+=monthly(1,'Cố định')
 cost[2]+=monthly(5,'Bảo hiểm')
 }
 if(Number.isFinite(plan[6])){if(work)cost[3]+=distributed(value(plan[6]),d,schedule)}
 else{
 if(active&&!Number.isFinite(other))gaps.add('Suất ăn '+short(d))
 cost[3]+=value(other)
 }
 }
 cost[0]=sum(salary)
 return {cost,salary,gaps:[...gaps],missing:gaps.size,total:recorded?sum(cost):null}
}
function unitLabor(d,n){
 if(!n||!data[d])return null
 const {cost,gaps}=costsFor(d,d)
 if(gaps.some(x=>/^(Viettech|Lương|Bảo hiểm)/.test(x)))return null
 return (cost[0]+cost[2])/n
}
function laborRows(a,b){
 const list=[]
 for(const d of dates(a,b)){
 const h=data['hours'+d],report=snapshot.days.get(d)
 if(!report?.kpi||!report.kpi.output)continue
 const n=report.kpi.output,total=h?sum(h):null,rows=report.rows.filter(r=>r.output)
 const std=rows.length&&rows.every(r=>lookup(r.model,d)!=null)?sum(rows.map(r=>r.output*lookup(r.model,d)))/60:null
 const amount=snapshot.cur?.daily.find(x=>x.date===d)?.amount
 const prev=snapshot.days.get(day(d,-1))
 list.push({d,h,n,total,std,mh:total&&std!=null?100*std/total:null,ot:total?100*h[1]/total:null,growth:sameHourGrowth(report,prev),w:unitLabor(d,n),price:n&&amount!=null&&!snapshot.cur.missing?amount/n:null})
 }
 return list
}
let liveKpi=true
function liveAlerts(a,b,u,w,current,old,cur,prev){
 let labels=liveKpi?['Sản lượng (EA)','Doanh thu','Đơn giá bình quân']:groups
 const x=liveKpi?[cur?.qty,revenueFor(a,b,cur?.amount).total,cur?.qty?cur.amount/cur.qty:null]:current.total==null?[]:costGroups(current.cost)
 const y=liveKpi?[prev?.qty,revenueFor(u,w,prev?.amount).total,prev?.qty?prev.amount/prev.qty:null]:old.total==null||old.missing||current.missing?[]:costGroups(old.cost)
 const options=each(['Chi phí','Chỉ số vận hành'],(t,i)=>'<button class="'+(+liveKpi===i?'primary':'')+'" onclick="liveKpi=!!'+i+';draw()">'+t+'</button>')
 const pick='<select aria-label="Ngưỡng cảnh báo" onchange="threshold=+this.value;draw()">'+each([0,5,10,20],v=>'<option value="'+v+'" '+(threshold===v?'selected':'')+'>Trên '+v+'%</option>')+'</select>'
 let rows=labels.map((n,i)=>({n,v:x[i],p:y[i]})).filter(r=>Number.isFinite(r.v)&&Number.isFinite(r.p))
 const ok=rows.length
 rows=rows.filter(r=>r.v!==r.p&&(!r.p||Math.abs(r.v/r.p-1)*100>threshold))
 const max=Math.max(1,...rows.map(r=>Math.abs(r.v-r.p)))
 const body=each(rows,r=>{
 const up=r.v>r.p,color=up!==liveKpi?'#d83d48':'#088557'
 const value=liveKpi?Math.abs(100*(r.v-r.p)/(r.p||1)):Math.abs(r.v-r.p)
 const width=liveKpi?Math.min(50,value/2):50*value/max
 return '<div class=variance><b>'+r.n+'</b><div><div style="position:absolute;width:'+width+'%;'+(up?'left':'right')+':50%;background:'+color+'"></div></div><b style="color:'+color+'">'+(liveKpi?'':money(r.v)+' · ')+ago(r.v,r.p)+'</b></div>'
 })
 return '<article id=alerts><div class=row><b>Cảnh báo biến động · '+(liveKpi?'Chỉ số vận hành':'Chi phí')+'</b><div>'+options+pick+'</div></div><p class=sub>'+range(a,b)+' so với '+range(u,w)+'</p>'+(body||'<p class=sub>'+(ok?'Không có biến động vượt ngưỡng.':'Chưa đủ dữ liệu hai kỳ.')+'</p>')+'</article>'
}
function liveDaily(cur,adj){
 const daily=new Map(cur?.daily.filter(r=>Number.isFinite(r.amount)).map(r=>[r.date,r.amount])||[])
 if(cur)for(const [d,n] of adj.entries)daily.set(d,(daily.get(d)||0)+n)
 const list=[...daily.keys()].sort().map(date=>({date,amount:daily.get(date)}))
 if(!list.length)return box('Kết quả kinh doanh theo ngày','Chưa có dữ liệu theo ngày.')
 const reports=list.map(r=>costsFor(r.date,r.date)),costs=reports.map(r=>r.total),full=costs.every(x=>x!=null)
 datesView=list.map(r=>r.date)
 daysView=list.map((r,i)=>(full?[r.amount,r.amount-costs[i],costs[i]]:[r.amount]).map(v=>v/1e6))
 return box('Kết quả kinh doanh theo ngày · Triệu VND'+(full&&reports.some(r=>r.missing)?' · Tạm tính':''),'<div class=legend id=dayInfo>'+dayLabel(list.length-1)+'</div>'+curves(datesView.map(d=>short(d).slice(0,5)),seq(full?3:1).map(j=>daysView.map(row=>row[j]))))
}
function liveOverview(){
 data=readLocal('cost',data)
 ensureOverview()
 const {a,b,u,w}=selected(),{cur,old,period:actual,month:acc,ready}=snapshot
 const current=costsFor(a,b),past=costsFor(u,w)
 const adj=revenueFor(a,b,cur?.amount),v=adj.total,c=current.total,p=c!=null&&v!=null&&!cur.missing?v-c:null
 const amounts=[v,c,p,p!=null&&v?p/v*100:null]
 const notes=[!ready?'Đang đọc NextERP…':cur?cur.missing?fmt(cur.missing)+' EA thiếu giá':adj.html?'Sau điều chỉnh':'Theo sản lượng · GMES':'Chưa đọc được GMES',c==null?'Chưa có chi phí đã lưu':current.missing?'Tạm tính · Đã ghi nhận':'Tổng 3 nhóm',p==null?'Chờ đủ dữ liệu':current.missing?'Tạm tính':'Sau chi phí',p!=null&&current.missing?'Tạm tính':'Trên doanh thu']
 let html=periodTabs()+'<p class=sub>'+range(a,b)+'　·　Theo ngày phát sinh　·　VND</p>'
 html+='<div class=cards>'+each(['Doanh thu','Chi phí','Lợi nhuận','Biên lợi nhuận'],(t,i)=>'<article><div class=row><b>'+t+'</b>'+icon([1,5,1,0][i])+'</div><strong>'+(amounts[i]==null?'—':i===3?rate(amounts[i]):money(amounts[i]))+'</strong><small>'+notes[i]+'</small></article>')+'</div>'
 html+=lineTicker(b)
 if(ready&&!cur)html+='<div class=liveNote>Chưa có báo cáo doanh thu. Kiểm tra hàm production và quyền GMES.</div>'
 html+='<div class="grid labor">'+liveAlerts(a,b,u,w,current,past,cur,old)+mhCharts(a,b,laborRows(a,b))+'</div>'
 const metrics=(k,n,from)=>[rate(k?.eff_st),...operations.overview(from,b),n==null?'—':fmt(n)]
 html+=gauges(a,b,metrics(actual,actual?.output??cur?.qty,a),metrics(acc,acc?.output,first(b)))
 const labels=[...new Set([...(cur?.amounts.keys()||[]),...(old?.amounts.keys()||[])])]
 const legend='<div class=legend><span>'+dot(0)+'Kỳ chọn</span>'+(old?'<span>'+dot(1)+'So với '+range(u,w)+'</span>':'')+'</div>'
 const revenue=cur&&labels.length?bars(labels.map(esc),labels.map(m=>cur.amounts.get(m)||0),labels.map(m=>old?.amounts.get(m)||0)):'Chưa có doanh thu theo model.'
 const cost=c!=null?costChart(current.cost,past.total==null||past.missing||current.missing?[]:past.cost,cur?.missing?null:v):'Chưa nhập đủ các nhóm chi phí.'
 html+='<div class=grid>'+box('Doanh thu theo model',legend+revenue)+box('Cơ cấu chi phí',c==null||past.total==null||past.missing||current.missing?cost:legend+cost)+'</div>'
 return html+liveDaily(cur,adj)
}
setInterval(()=>{
 if(!authorized||document.hidden||page!==0||mode===2||isSample()||focusPanel>=0||$('pop').open||document.activeElement.matches('input,select'))return
 resetOverview();draw()
},300000)

// Reconcile original entries, without adding the allocated costs a second time.
let auditMonth=''
const dong=n=>Number.isFinite(n)?n.toLocaleString('en-US',{maximumFractionDigits:2}):'—'
function costRegister(){
 const months=new Set(),daily=[],weekly=[],monthly=[],legacy=[],csv=[]
 const selected=m=>{months.add(m);return !auditMonth||auditMonth===m}
 const edit=k=>'<button type=button onclick="editEntry(&quot;'+k+'&quot;)">Sửa</button>'
 const keys=Object.keys(data).sort().reverse()
 let salary=0,agency=0,fixed=0
 const labels=['Cố định gồm mua hàng','Lương người nước ngoài','Bảo hiểm','Suất ăn','Phát sinh CT','Phát sinh SV','Phát sinh TV','Kế hoạch chi phí','Lợi nhuận kế hoạch']
 const seen=new Set()
 for(const k of keys){
 const v=data[k]
 if(/^20\d\d-\d\d-\d\d$/.test(k)&&selected(k.slice(0,7))){
 const hours=data['hours'+k]||[],amount=sum(v)
 salary+=amount;seen.add(k)
 daily.push([short(k),...v.map(dong),'<b>'+dong(amount)+'</b>',dong(hours[0]),dong(hours[1]),edit(k)])
 csv.push([k,'Lương ngày',...v,amount,hours[0],hours[1]])
 }
 if(/^20\d\d-W\d\d$/.test(k)){
 const jan=k.slice(0,4)+'-01-04',mon=day(jan,1-(new Date(jan).getUTCDay()||7)+7*(+k.slice(-2)-1))
 const work=weekDays(mon),n=work.filter(d=>selected(d.slice(0,7))).length
 if(!n)continue
 const amount=sum(work.filter(d=>selected(d.slice(0,7))).map(d=>distributed(v[0],d,work)))
 agency+=amount
 weekly.push([k,range(mon,day(mon,6)),dong(v[0]),n+'/'+work.length,dong(amount),edit(k)])
 csv.push([k,'Viettech','','','',amount,'','',v[0]])
 }
 if(/^20\d\d-\d\d$/.test(k)&&selected(k)){
 const plan=monthlyCosts(k)
 const values=[1,4,5,6,7,8,9,2,3].map(i=>plan[i])
 const amount=sum(values.slice(0,7).filter(Number.isFinite))
 fixed+=amount
 monthly.push([k+' · '+plan[0]+' ngày',...values.map(dong),'<b>'+dong(amount)+'</b>',edit(k)])
 values.forEach((x,i)=>csv.push([k,labels[i],'','','',i<7?x:'','','',x]))
 }
 }
 const oldDays=new Set(keys.filter(k=>/^(meal|other)20\d\d-\d\d-\d\d$/.test(k)).map(k=>k.slice(-10)))
 for(const d of oldDays){
 const m=d.slice(0,7)
 if(!selected(m))continue
 const value=data['meal'+d]?.[0]??data['other'+d]?.[1],counted=!Number.isFinite(data[m]?.[6])
 if(counted)fixed+=value
 legacy.push([short(d),dong(value),counted?'Đã tính':'Đã thay bằng suất ăn tháng'])
 csv.push([d,'Suất ăn cũ','','','',counted?value:0,'','',value])
 }
 const missing=auditMonth?dates(first(auditMonth+'-01'),last(auditMonth+'-01')).filter(d=>d<=today&&working(d)&&!seen.has(d)):[]
 const section=(name,h,rows)=>'<h3>'+name+' · '+rows.length+'</h3>'+(rows.length?table(h,rows):'<p class=sub>Chưa có dữ liệu trong kỳ.</p>')
 const summary=[['Tổng đã nhập',salary+fixed+agency],['Lương ngày',salary],['Viettech',agency],['Chi phí tháng và suất ăn cũ',fixed]]
 const html='<div class=row><h2>Đối soát chi phí · VND</h2><div><select aria-label="Kỳ đối soát" onchange="auditMonth=this.value;refreshRegister()"><option value="">Tất cả các tháng</option>'+each([...new Set([...months,today.slice(0,7),auditMonth])].filter(Boolean).sort().reverse(),m=>'<option '+(m===auditMonth?'selected':'')+'>'+m+'</option>')+'</select> <button onclick="exportCosts()">Tải CSV</button> <button onclick="document.getElementById(&quot;payfile&quot;).closest(&quot;article&quot;).scrollIntoView()">Nhập liệu ↓</button></div></div>'+
 '<div class=amounts>'+each(summary,([name,n])=>'<div>'+name+'<b>'+dong(n)+'</b></div>')+'</div><p class=sub>Tổng các khoản đã lưu trên trình duyệt này, chưa phân bổ theo ngày. Không cộng kế hoạch. Tuần giao tháng tính theo số ngày làm việc thuộc tháng chọn.</p>'+
 (missing.length?'<p style="color:#ad5300">Ngày trong tuần chưa có lương · '+missing.map(d=>short(d).slice(0,5)).join(', ')+'</p>':'')+
 section('Lương và giờ công','Ngày|CT|SV|TV|Tổng lương|Giờ thường|Giờ OT|',daily)+
 section('Viettech','Tuần|Kỳ|Cả tuần|Số ngày|Trong kỳ|',weekly)+
 section('Thiết lập tháng','Tháng|'+labels.join('|')+'|Tổng chi phí tháng|',monthly)+
 (legacy.length?section('Suất ăn đã nhập theo ngày','Ngày|Suất ăn|Trạng thái',legacy):'')
 return {html,csv}
}
function refreshRegister(){
 const area=$('register')
 if(area)area.innerHTML=costRegister().html
}
function editEntry(k){
 if(k.length===10)return manualPay(k)
 const type=k.includes('W')?'week':'month'
 const picker=document.querySelector('#app input[type='+type+']')
 if(picker.value!==k){picker.value=k;picker.dispatchEvent(new Event('change'))}
 const field=document.querySelector('#app form[data-key="'+k+'"] input')
 field.closest('article').scrollIntoView({block:'center'});field.focus({preventScroll:true})
}
function exportCosts(){
 const rows=[['Kỳ','Khoản mục','CT','SV','TV','Tính vào tổng VND','Giờ thường','Giờ OT','Giá trị gốc'],...costRegister().csv]
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
 a.download='Chi-phi-'+(auditMonth||'tat-ca')+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
