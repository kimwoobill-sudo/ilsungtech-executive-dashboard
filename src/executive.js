
const $=id=>document.getElementById(id),names=['Tổng quan','Revenue Simulation','Sản xuất','Chất lượng','Pending Loss','Nhân sự','Quản trị','ST model','Factory Action Center','Phân tích','Sản xuất (auto)'],colors=['#123778','#5cbc80','#699aca','#16804e'],paths=['M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z','M3 20h18M6 16V9m6 7V3m6 13v-5','M3 21V4h4v9l7-5v5l7-5v13z','M12 2l9 4v6q0 6-9 10-9-4-9-10V6z M8 11l3 3 5-5','M15 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M3 21q0-6 8-6t8 6M17 4q6 4 0 8M19 15l3 5','M4 16L17 3l4 4L8 20l-5 1z M14 6l4 4'],icon=i=>'<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[i]+'"/></svg>',fmt=n=>Math.round(n).toLocaleString('vi-VN'),dec=n=>n.toLocaleString('vi-VN',{maximumFractionDigits:2}),sum=a=>a.reduce((s,v)=>s+v,0),each=(a,f)=>a.map(f).join(''),seq=n=>Array.from({length:n},(_,i)=>i),title=t=>'<h2>'+t+'</h2>',table=(h,r)=>'<div class=scroll><table><tr>'+each(h.split('|'),v=>'<th>'+v+'</th>')+'</tr>'+each(r,row=>'<tr>'+each(row,v=>'<td>'+v+'</td>')+'</tr>')+'</table></div>',box=(t,s)=>'<article>'+title(t)+s+'</article>',dot=i=>'<i style="background:'+colors[i]+'"></i>',models=['M01 Block 3','M02','M03 Block 3','M04','M05 Block 3'],groups=['Chi phí lương','Chi phí cố định','Suất ăn'],wages=['Lương CT','Lương SV','Lương TV'],tabs=['Lũy kế tháng','Forecast tháng','Kế hoạch','Hôm nay','Hôm qua','Tùy chọn']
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
if(page!==0&&document.body.classList.contains('tvBoard'))stopTV()
today=nowDay()

$('crumb').textContent=names[page];$('nav').innerHTML=each([0,9,8,1,2,10,3,4,5,...(admin?[6]:[])],i=>(i===0?'<p>ĐIỀU HÀNH</p>':i===6?'<p>THIẾT LẬP</p>':'')+'<button class="'+(page===i?'on':'')+'" onclick="go('+i+')">'+icon([0,1,2,3,1,4,5,5,3,2,2][i])+names[i]+'</button>')
const nav=$('nav'),activeNav=nav.querySelector('.on')
if(activeNav){
 activeNav.setAttribute('aria-current','page')
 if(window.matchMedia('(max-width:850px)').matches)nav.scrollLeft+=activeNav.getBoundingClientRect().left-nav.getBoundingClientRect().left-(nav.clientWidth-activeNav.offsetWidth)/2
}
stopAutoPlan();board.stop();stopAnalysis()
document.body.classList.toggle('tower',page===0)
drawSection()
if(!$('screen').hidden)showTV()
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
const active=[600,200,300,100],present=[590,195,290,95] // Simulation only
function metrics(a,b){
let r=calc(a,b),n=r.n,z=Math.sin(index(b)*.75+n),qty=(r.rev+(a<=today&&today<=b?liveRev(today)-calc(today,today).rev:0))/14500
return [rate(stats(a,b).st),rate(stats(a,b).oq),rate(stats(a,b).lr),dec(b===today?100*sum(present)/sum(active):97+z)+'%',fmt(b===today?sum(present):1164+z*12),fmt(balance(b)[0]),fmt(qty)].map((x,i)=>!n&&i!==5&&i!==6?'—':x)}
let admin=false,adminTab=0
function adminPage(){
 if(!admin)return ''
 const tabs=['Chi phí','Kế hoạch & doanh thu','ST model']
 const m=month||today.slice(0,7)
 return financeSync.panel()+'<div id=tabs>'+each(tabs,(label,i)=>'<button class="'+(i===adminTab?'primary':'')+'" onclick="adminTab='+i+';draw()">'+label+'</button>')+'</div>'+
 [entry,()=>picker('month','month',m)+setupPanel(m),master][adminTab]()
}
function lineTicker(d){
 const notes=[...(snapshot.lineAlerts||[])]
 const quality=snapshot.reports?.quality
 if(quality?.goal!=null)for(const row of quality.rows){
  if(row.rate>quality.goal)notes.push(row.line+' · OQC '+rate(row.rate))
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
 return data['goals'+m]??[window.defaultST??65,3,1,97,1200,10000,1500000]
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
 if(f.dataset.key.startsWith('processing')&&!(values[0]>0)){out.textContent='Đơn giá phải lớn hơn 0';return}
 if(f.dataset.key.startsWith('fx')&&!(values[0]>0)){out.textContent='Tỷ giá phải lớn hơn 0';return}
 if(values.some(n=>!Number.isFinite(n)||n<0||n>Number.MAX_SAFE_INTEGER)){out.textContent='Kiểm tra lại giá trị nhập.';return}
 if(f.dataset.key.startsWith('goals')){
  // Retain historic storage slots so ST and production targets keep their indices.
  [values[0],values[1]]=[values[1],values[0]]
  values.splice(2,0,...monthlyGoals(f.dataset.key.slice(5)).slice(2,6))
 }
 try{putPlan(f.dataset.key,values);delete f.dataset.financeEdit;resetOverview();out.textContent='Đã lưu trên trình duyệt này.'}
 catch{out.textContent='Không lưu được. Kiểm tra quyền lưu dữ liệu.'}
}
function setupPanel(m){
 const fields=(key,body)=>'<form data-key="'+key+(key==='processing'?m.slice(0,4):m)+'" onsubmit="event.preventDefault();saveSetup(this)" oninput="this.querySelector(\'output\').textContent=\'Chưa lưu thay đổi\'">'+body+'<button class=primary>Lưu thay đổi</button> <output role=status></output></form>'
 const goals=monthlyGoals(m),adj=data['income'+m]??[0,1,0,1]
 const targets='<label>Tỷ lệ lỗi OQC (%)<input type=number min=0 max=100 step=0.1 required value="'+goals[1]+'"></label><label>Hiệu suất ST (%)<input type=number min="0.1" max=100 step="0.1" required value="'+goals[0]+'"></label><label>Sản lượng (EA)'+moneyInput(goals[6])+'</label>'
 const changes=each(['+ Doanh thu tháng trước chuyển qua','− Phế Samsung khấu trừ'],(n,i)=>'<label>'+n+' (VND)'+moneyInput(adj[2*i])+'</label><label>Ngày ghi nhận<input type=date required min="'+m+'-01" max="'+last(m+'-01')+'" value="'+m+'-'+String(adj[2*i+1]).padStart(2,'0')+'"></label>')
 return '<div class=grid id=monthlySetup>'+box('Đơn giá gia công · '+m.slice(0,4),fields('processing','<label>VND/phút<input type=number min=0.01 step=0.01 required value="'+(data['processing'+m.slice(0,4)]?.[0]??'')+'"></label><p>Giá model (VND/EA) = ST (phút/EA) × đơn giá năm sản xuất.</p>'))+box('Tỷ giá USD · '+m,fields('fx','<label>VND cho 1 USD'+moneyInput(data['fx'+m]?.[0]??26200)+'</label>'))+box('Kế hoạch vận hành · '+m,fields('goals',targets))+box('Điều chỉnh doanh thu · '+m,'<p class=sub>Nhập số dương. Mỗi khoản tính một lần vào ngày ghi nhận trong báo cáo thực tế và Forecast. Mục tiêu doanh thu giữ nguyên.</p>'+fields('income',changes))+'</div>'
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
 const r=isSample()?{salary:window.sal,cost:window.parts}:mode===1?snapshot.projected:selectedCosts(a,b)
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
txt((simMode==='forecast'?'FORECAST':'THỰC TẾ')+(ledger.priceGaps||ledger.missing?' · TẠM TÍNH':''),1560,40,17,'#86e5b4',true,true)
txt((unit===1?'VND':'Triệu VND')+'   /   Đơn giá VND/EA   /   Số âm trong ngoặc',1560,78,18,'white',false,true)
let q=weekly().all
each(['Doanh thu điều chỉnh','Tổng chi phí','Lợi nhuận','Biên lợi nhuận'],(l,i)=>{txt(l,40+i*390,139,17,'#536582');txt(q[[7,18,20,21][i]]==null?'—':i===3?q[21]==null?'—':dec(q[21])+'%':money(q[[7,18,20][i]]),40+i*390,172,25,'#10396a',true)})
rows.forEach((row,i)=>{let y=190+39*i,sub=row.classList.contains('subtotal'),w=1250/(row.cells.length-1)
rect(25,y,1550,39,!i?'#153868':sub?'#dceaf6':i%2?'#f4f8fc':'white')
if(i)rect(1575-w,y,w,39,sub?'#bfead4':'#e7f6f0')
Array.from(row.cells).forEach((td,j)=>{let v=td.innerText.replace('↳ ', '').split('\n');v.forEach((s,k)=>txt(s,j?312+w*j:36,y+(v.length>1?16+k*17:26),v.length>1?14:17,!i?'white':s.startsWith('(')?'#b93242':'#10294a',sub||!i||j===row.cells.length-1,!!j))})})
txt('CT & SV theo tháng    •    TV 26–25    •    Suất ăn 21–20    •    Δ so với tuần trước',35,H-20,16,'#516580')
let a=document.createElement('a');a.download='IL-SUNG-Revenue-'+month+'.png';a.href=c.toDataURL();a.click()}
function picker(k,t,v){return '<input aria-label="'+k+'" style="width:auto" type='+t+' value="'+v+'" onchange="if(this.value){'+k+'=this.value;draw()}">'}
const kNames=['Hiệu suất ST','Tỷ lệ lỗi OQC','Material Loss Rate','Tỷ lệ đi làm','Nhân lực Working','Pending Loss','Sản lượng (EA)']
function gauges(a,b,actual,mtd){
const limits=[...monthlyGoals(b.slice(0,7))]
if(!isSample()){
 const reports=snapshot?.reports
 limits.splice(1,5,reports?.quality?.goal,reports?.quality?.lossGoal,reports?.manpower?.attendanceGoal,reports?.manpower?.target,reports?.pending?.ea?.goal)
}
const goals=limits.map((v,i)=>!Number.isFinite(v)?'—':([1,2,5].includes(i)?'≤ ':'')+v.toLocaleString('vi-VN')+(i<4?'%':''))
return '<section class=ops><div class=row><h2>Chỉ số vận hành</h2><small>'+range(a,b)+'　·　Vạch dọc là kế hoạch hoặc ngưỡng chuẩn</small></div><div class=meters>'+each(kNames,(n,i)=>{
let v=Number(actual[i].replaceAll('.','').replace(',','.').replace('%','')),g=limits[i],limit=[1,2,5].includes(i),ok=limit?v<=g:v>=g,scale=Math.max((g||0)*1.18,v||0,0.01),color=isNaN(v)||!Number.isFinite(g)?'#8293aa':ok?'#189966':i===6?'#2058ab':'#dc7239'
return '<article style="--accent:'+color+'"><b>'+n+'</b><strong>'+actual[i]+'</strong><div class=meter><div style="width:'+((v||0)/scale*100)+'%"></div><em style="'+(Number.isFinite(g)?'':'display:none;')+'left:'+100*(g||0)/scale+'%"></em></div><small>Lũy kế tháng <b>'+mtd[i]+'</b></small><small>'+(i===4?'Định biên':limit?'Ngưỡng':'Kế hoạch')+' <b>'+goals[i].split(' ·')[0]+'</b></small></article>'})+'</div></section>'}
let unit=1000000
let simMode='actual',ledger=null
function ledgerRange(){
 const a=month+'-01',forecast=simMode==='forecast'
 const b=forecast||last(a)<today?last(a):day(today,-1)
 return {a,b,forecast,key:[a,b,simMode,today].join(':')}
}
async function actualRevenueRows(a,b,valid,report=null){
 const r=report??(await api(b,true,{report:'revenue',period:'month'})).revenue
 if(!valid())return
 if(!Number.isFinite(r?.amount)||!Array.isArray(r.daily))throw Error('Chi tiết GMES chưa hợp lệ.')
 const amounts=new Map(b===a?[[a,r.amount]]:r.daily.map(x=>[x.date,x.amount]))
 const reconcile=Math.abs(sum([...amounts.values()])-r.amount)>1
 const rows=dates(a,b).map(d=>({d,amount:amounts.get(d)??0,qty:0,actual:true,hasAmount:amounts.has(d)}))
 const queue=rows.filter(x=>reconcile||amounts.has(x.d))
 async function worker(){
  while(queue.length&&valid()){
   const row=queue.shift(),result=await api(row.d,false,{report:'revenue',period:'day'}).catch(()=>null)
   if(!valid())return
   row.qty=result?.revenue?.qty??null
   row.available=Number.isFinite(row.qty)&&Number.isFinite(result?.revenue?.amount)&&(amounts.has(row.d)||row.qty>0)
   if(reconcile)row.amount=result?.revenue?.amount??NaN
  }
 }
 await Promise.all([worker(),worker(),worker()])
 if(!valid())return
 if(!(Math.abs(sum(rows.map(x=>x.amount))-r.amount)<=1))throw Error('Chi tiết GMES chưa khớp tổng tháng. Vui lòng cập nhật lại.')
 return {rows,missing:r.missing}
}
function legacyRows(days,fc){
 let projectedQty=0
 return days.map(row=>{
  const actual=fc.actual?.get(row.d)
  if(actual)return {...row,...actual,actual:true}
  const previous=Math.round(projectedQty*fc.price)
  if(row.qty==null||!Number.isFinite(fc.price))return {...row,amount:null}
  projectedQty+=row.qty
  return {...row,amount:Math.round(projectedQty*fc.price)-previous,actual:false}
 })
}
function forecastRows(days,fc){
 if(fc.legacy)return legacyRows(days,fc)
 return days.map(row=>{
  const actual=fc.actual?.get(row.d),plan=row.source
  const planned=plan?.qty??(row.offDay?0:null)
  const current=row.d===fc.productionDay
  if(fc.planMonth){
   return {...row,qty:planned??null,amount:planned===0?0:plan?.amount??null,actual:false}
  }
  if(actual&&(!fc.productionDay||row.d<fc.productionDay||current&&(planned==null||actual.qty>planned))){
   return {...row,...actual,actual:true}
  }
  if(current&&actual&&!Number.isFinite(actual.qty))return {...row,qty:null,amount:null}
  const amount=planned===0?0:Number.isFinite(plan?.amount)?plan.amount:null
  return {...row,qty:planned??null,amount,actual:false}
 })
}
function prebuildValues(plan,actual,missing=0){
 if(!Number.isFinite(plan)||!Number.isFinite(actual)||plan<0||actual<0)throw Error('Invalid prebuild revenue')
 return {plan,actual,extra:Math.max(0,actual-plan),missing}
}
async function readPrebuild(a,b,valid){
 const through=[b,day(today,-1)].sort()[0]
 if(through<a)return {empty:true}
 const [plans,response]=await Promise.all([planRevenueRows(a,through,valid),api(through,true,{report:'revenue',period:'month'})])
 if(!valid())return null
 const r=response?.revenue
 return {...prebuildValues(sum(plans.rows.map(x=>x.amount)),r?.amount,(plans.missing||0)+(r?.missing||0)),a,b:through}
}
function prebuildHTML(state,forecast=false,compact=false){
 if(compact){
  const label='<b>Prebuild đến D−1</b>'
  const status=!state?'Đang đối chiếu…':state.error?'Thiếu dữ liệu đối chiếu':state.empty?'Chưa có ngày chốt':''
  if(status)return '<article>'+label+'<span>'+status+'</span></article>'
  return '<article>'+label+'<strong>'+money(state.extra)+'</strong>'+
   (state.missing?'<b>Tạm tính · Thiếu giá</b>':'')+
   '<span>Kế hoạch '+money(state.plan)+'</span><span>GMES '+money(state.actual)+'</span>'+
   '<details><summary>Chi tiết</summary><p>'+range(state.a,state.b)+' · Phần vượt kế hoạch trước chuyển kỳ và tiền phế. Chưa xác nhận đủ điều kiện xuất, chưa cộng vào doanh thu và lợi nhuận.</p></details></article>'
 }
 const note='Phần vượt kế hoạch là tiềm năng prebuild, chưa xác nhận đủ điều kiện xuất. Chưa cộng vào doanh thu và lợi nhuận chính.'+
 (forecast?' Có thể đã nằm trong kế hoạch các ngày còn lại. Cần đối chiếu PO để xác định phần xuất thêm ngoài Forecast.':'')
 if(!state)return '<article><b>Prebuild · Vượt kế hoạch đến D−1</b><p>Đang đối chiếu doanh thu…</p></article>'
 if(state.error)return '<article><b>Prebuild · Vượt kế hoạch đến D−1</b><p>Chưa đọc đủ dữ liệu để đối chiếu.</p></article>'
 if(state.empty)return '<article><b>Prebuild · Vượt kế hoạch đến D−1</b><p>Chưa có ngày đã chốt.</p></article>'
 return '<article><b>Prebuild · Vượt kế hoạch đến D−1'+(state.missing?' · Tạm tính':'')+'</b><strong>'+money(state.extra)+'</strong><p>'+range(state.a,state.b)+' · Kế hoạch '+money(state.plan)+' · Thực tế GMES '+money(state.actual)+'</p><p>'+note+' So sánh trước chuyển kỳ và tiền phế.'+(state.missing?' Còn EA thiếu giá nên chênh lệch chưa đầy đủ.':'')+'</p></article>'
}
async function planRevenueRows(a,b,valid){
 const fc=await fetchForecast(a,b,valid,false)
 if(!valid())return
 const rows=forecastRows(projectDays(a,b,fc.weeks,fc.outputs,fc.actual),fc)
 if(rows.some(r=>!Number.isFinite(r.qty)||!Number.isFinite(r.amount)))throw Error('Chi tiết kế hoạch chưa hợp lệ.')
 return {rows,missing:rows.reduce((n,r)=>n+(r.source?.missingQty||0),0)}
}
async function loadLedger(){
 const {a,b,forecast,key}=ledgerRange()
 if(ledger?.key===key)return
 const state=ledger={key,loading:true}
 readPrebuild(a,b,()=>ledger===state).then(result=>{
  if(ledger!==state)return
  state.prebuild=result
  if(!state.loading&&page===1)draw()
 }).catch(()=>{
  if(ledger!==state)return
  state.prebuild={error:true}
  if(!state.loading&&page===1)draw()
 })

 try{
 if(forecast){
 const fc=await fetchForecast(a,b,()=>ledger===state)
 if(state!==ledger)return
 const days=projectDays(a,b,fc.weeks,fc.outputs,fc.actual)
 state.legacy=fc.legacy
 if(fc.legacy&&fc.price==null)throw Error("Thiếu đơn giá GMES.")
 state.rows=forecastRows(days,fc)
 const unpriced=state.rows.filter(r=>!r.actual&&r.qty>0&&!Number.isFinite(r.amount))
 if(unpriced.length){
  state.error=priceWarning(state.rows)||'Thiếu giá model. Kiểm tra Quản trị.'
 }
 else if(state.rows.some(r=>!Number.isFinite(r.qty)||!Number.isFinite(r.amount)))throw Error('Chưa có tuần dự báo hoặc doanh thu thực tế trên NextERP.')
 state.priceGaps=missingModels(state.rows).length>0
 state.missing=fc.missing
 state.bases=new Map(state.rows.map(r=>[r.d,r.base]))
 }else{
 const actual=await planRevenueRows(a,b,()=>ledger===state)
 if(state!==ledger)return
 state.rows=actual.rows;state.missing=actual.missing
 }
 }catch(e){state.error=e.message?.startsWith('Chi tiết')||e.message?.startsWith('Thiếu đơn')||e.message?.startsWith('Chưa có tuần')?e.message:'Không tải được báo cáo NextERP.'}
 if(ledger!==state)return
 state.loading=false
 if(page===1)draw()
 if(!$('screen').hidden)showTV()
}
function accountingPeriodCosts(a,b,start,end,bases=null,audit=null){
 const accountingMonth=a.slice(0,7)
 const previousMonth=day(a,-1).slice(0,7)
 const tvStart=previousMonth+'-26',tvEnd=accountingMonth+'-25',mealStart=previousMonth+'-21',mealEnd=accountingMonth+'-20'
 const plan=monthlyCosts(accountingMonth)
 // Forecast rows start on the 1st, but the temporary wage cycle starts on the 26th.
 const previousWages=bases?Object.keys(data).filter(d=>/^20\d\d-\d\d-\d\d$/.test(d)&&d<a&&working(d)&&Number.isFinite(data[d]?.[2])).sort():[]
 const tvDays=dates(tvStart,tvEnd).filter(working),mealDays=dates(mealStart,mealEnd).filter(working)
 const cache=new Map()
 function cycleCosts(start,end){
  const cost=[0,0,0,0],salary=[0,0,0,0,0],extras=[0,0,0],gaps=new Set()
  let recorded=false
  for(const d of dates(start,end)){
   if(!cache.has(d))cache.set(d,costsFor(d,d,bases,true))
   const c=cache.get(d),calendar=d>=a&&d<=b,tv=d>=tvStart&&d<=tvEnd,meal=d>=mealStart&&d<=mealEnd
   if(calendar){
    for(const i of [0,1,3,4])salary[i]+=c.salary[i]
    for(const i of [0,1])extras[i]+=c.extras?.[i]??0
    cost[1]+=c.cost[1];cost[2]+=c.cost[2]
   }
   let tvRef=null,tvPay=null,tvExtra=0
   if(tv){
    let wage=data[d]?.[2]??bases?.get(d)?.[2]
    if(bases&&d<a&&working(d)&&!Number.isFinite(wage)){
     const ref=previousWages.findLast(x=>x<d)
     if(ref){wage=data[ref][2];tvRef=ref}
    }
    const extra=distributed(plan[9],d,tvDays)
    tvPay=Number.isFinite(wage)?wage:working(d)?null:0
    tvExtra=extra
    extras[2]+=extra
    salary[2]+=(wage??0)+extra
    if(working(d)&&!Number.isFinite(wage))gaps.add('Lương TV '+short(d))
   }
   if(audit&&(calendar||tv)){
    const amounts=[0,1].map(i=>calendar?[c.salary[i]-(c.extras?.[i]??0),c.extras?.[i]??0]:null)
    amounts.push(tv?[tvPay,tvExtra]:null)
    const ref=tvRef||audit.refs.get(d)
    const holiday=data['holiday'+d]
    const source=data[d]?(holiday?'Lễ · Thực nhập':'Thực nhập'):holiday?'Lễ hưởng lương':!working(d)?'Ngày nghỉ':ref?'Theo '+short(ref):'Thiếu lương'
    if(calendar&&working(d)&&!data[d]&&!bases?.get(d))for(const i of [0,1])amounts[i][0]=null
    audit.rows.push({d,source,amounts})
   }
   if(meal){
    const mealValue=data['meal'+d]?.[0]??data['other'+d]?.[1]
    cost[3]+=Number.isFinite(plan[6])?distributed(plan[6],d,mealDays):mealValue??0
    if(working(d)&&!Number.isFinite(plan[6])&&!Number.isFinite(mealValue))gaps.add('Suất ăn '+short(d))
    if(Number.isFinite(plan[6])||Number.isFinite(mealValue))recorded=true
   }
   for(const gap of c.gaps){
    const dailyWage=gap.startsWith('Lương ')&&!gap.startsWith('Lương nước ngoài ')
    if(calendar&&!gap.startsWith('Suất ăn')&&!dailyWage)gaps.add(gap)
    if(calendar&&dailyWage){
     const base=data[d]??bases?.get(d)
     if(![0,1].every(i=>Number.isFinite(base?.[i])))gaps.add('Lương CT/SV '+short(d))
    }
    if(meal&&gap.startsWith('Suất ăn')&&!Number.isFinite(plan[6]))gaps.add(gap)
   }
   if(c.total!=null&&(calendar||tv||meal))recorded=true
  }
  cost[0]=sum(salary)
  return {cost,salary,extras,total:recorded?sum(cost):null,missing:gaps.size,gaps:[...gaps]}
 }
 return cycleCosts(start,end)
}
function accountingCosts(a,b,bases=null){
 const parts=[]
 let from=a
 while(from<=b){
  const monthStart=first(from),to=[last(from),b].sort()[0]
  const start=from===monthStart?day(monthStart,-1).slice(0,7)+'-21':from
  parts.push(accountingPeriodCosts(monthStart,to,start,to,bases))
  from=day(to,1)
 }
 return combineCosts(parts)
}
function combineCosts(parts){
 const cost=[0,0,0,0],salary=[0,0,0,0,0],gaps=new Set()
 for(const p of parts){p.cost.forEach((v,i)=>cost[i]+=v);p.salary.forEach((v,i)=>salary[i]+=v);p.gaps.forEach(g=>gaps.add(g))}
 return {cost,salary,gaps:[...gaps],missing:gaps.size,total:parts.some(p=>p.total!=null)?sum(cost):null}
}
function weekly(){
 const {a,b,forecast}=ledgerRange(),weeks=[]
 const cycleStart=day(a,-1).slice(0,7)+'-21'
 const payAudit=forecast?{refs:new Map(ledger.rows.map(r=>[r.d,r.ref])),rows:[]}:null
 const accountingRows=dates(cycleStart,b).map(d=>ledger.rows.find(r=>r.d===d)||{d,qty:0,amount:0})
 const adj=data['income'+month]||[0,1,0,1]
 function group(rows){
 const start=rows[0].d,end=rows.at(-1).d
 const c=accountingPeriodCosts(a,b,start,end,ledger.bases,rows===accountingRows?payAudit:null)
 const q=Array(26).fill(null)
 q[0]=rows.filter(r=>r.d>=a&&working(r.d)).length
 q[2]=rows.every(x=>Number.isFinite(x.qty))?sum(rows.map(x=>x.qty)):null
 q[3]=sum(rows.map(x=>x.amount))
 q[4]=rows.some(r=>r.d.slice(0,7)===month&&+r.d.slice(-2)===adj[3])?-adj[2]:0
 q[6]=rows.some(r=>r.d.slice(0,7)===month&&+r.d.slice(-2)===adj[1])?adj[0]:0
 q[7]=q[3]+q[4]+q[6]
 if(c.total!=null){
 c.salary.forEach((x,i)=>q[i+8]=x)
 q[13]=c.cost[0]+c.cost[2];q[14]=c.cost[3];q[15]=c.cost[2];q[16]=c.cost[1]
 q[18]=c.total
 // A monthly missing-price count cannot invalidate every week, including cost-only weeks.
 const noPricedOutput=(ledger.missing||rows.some(r=>!r.actual&&r.source?.missingQty))&&q[3]===0&&q[2]!==0
 if(!noPricedOutput&&Number.isFinite(q[7])&&Number.isFinite(q[18])){
 q[20]=q[7]-q[18];q[19]=q[20]-q[6];q[21]=q[7]>0?q[20]/q[7]*100:null
 }
 if(q[2]){q[23]=q[18]/q[2];q[24]=q[20]==null?null:q[20]/q[2]}
 q[25]=q[7]?q[18]/q[7]*100:null
 }
 q[22]=q[2]?q[7]/q[2]:null
 return {start,end,v:q,extras:c.extras,missing:c.missing,gaps:c.gaps}
 }
 for(const row of accountingRows){
 const w=wk(row.d)
 if(weeks.at(-1)?.w!==w)weeks.push({w,rows:[]})
 weeks.at(-1).rows.push(row)
 }
 for(const w of weeks)Object.assign(w,group(w.rows))
 const total=group(accountingRows)
 return {weeks,all:total.v,b,wageRows:payAudit?.rows,costGaps:forecast?total.gaps:[],partial:total.missing||ledger.missing||ledger.priceGaps}
}
function weeklyTV(){
 if(ledgerRange().a>ledgerRange().b)return 'Chưa có ngày sản xuất đã kết thúc.'
 loadLedger()
 return ledger.loading?'Đang tải…':ledger.error||hist(weekly().weeks)
}
function hist(weeks){
let ids=[7,18,20],vals=weeks.flatMap(r=>ids.map(i=>r.v[i])),min=Math.min(0,...vals),max=Math.max(1,...vals),factor=152/(max-min),base=26+max*factor,width=900/weeks.length
return '<div class=legend>'+each(['Doanh thu điều chỉnh','Tổng chi phí','Lợi nhuận'],(s,i)=>'<span>'+dot(i)+s+'</span>')+' · Triệu VND</div><svg class="plot hist" viewBox="0 0 920 230"><path d="M0 '+base+'H920" stroke="#bacbdc"/>'+each(weeks,(r,j)=>'<g>'+each(ids,(id,k)=>{let n=r.v[id];if(n==null)return '';let x=10+(j+.5)*width+(k-1)*width*.245,h=Math.abs(n*factor),y=n<0?base:base-h;return '<rect rx="3" x="'+(x-width*.1)+'" y="'+y+'" width="'+width*.2+'" height="'+h+'" fill="'+(n<0?'#d85558':colors[k])+'"><title>'+fmt(n)+' VND</title></rect><text x="'+x+'" y="'+(n<0?y+h+14:y-6)+'">'+fmt(n/1e6)+'</text>'})+'<text x="'+(10+(j+.5)*width)+'" y="217">'+r.w.slice(5)+'</text></g>')+'</svg>'}
function profitAnalysis(all){
 if(![7,13,14,16,20].every(i=>Number.isFinite(all[i])))return box('Phân tích doanh thu, chi phí và lợi nhuận','Chưa đủ dữ liệu để phân tích.')
 const vals=[all[7],-all[13],-all[14],-all[16]],labels=['Doanh thu','Lương & BH','Suất ăn','Chi phí cố định','Lợi nhuận']
 let level=0;const ranges=vals.map(v=>[level,level+=v]);ranges.push([0,all[20]])
 const max=Math.max(1,...ranges.flat()),min=Math.min(0,...ranges.flat()),y=v=>210-(v-min)*170/(max-min)
 const svg='<svg viewBox="0 0 760 270" style="min-width:600px;width:100%">'+ranges.map(([a,b],i)=>{
 const x=30+i*146
 return '<rect x="'+x+'" y="'+y(Math.max(a,b))+'" width="90" height="'+Math.max(1,Math.abs(y(a)-y(b)))+'" rx="3" fill="'+(i===0?'#347ea4':i===4?'#19846e':'#d95551')+'"/><text x="'+(x+45)+'" y="'+(y(Math.max(a,b))-8)+'" text-anchor="middle">'+dec((i===4?b:b-a)/1e9)+'</text><text x="'+(x+45)+'" y="244" text-anchor="middle" font-size="12">'+labels[i]+'</text>'
 }).join('')+'</svg>'
 return box('Phân tích doanh thu, chi phí và lợi nhuận','<p class=sub>Tỷ VND · Không bao gồm Material Loss</p><div class=scroll>'+svg+'</div>')
}
function breakEven(all){
 const configuredFixed=monthlyCosts(month)[1]
 const fixed=Number.isFinite(configuredFixed)?configuredFixed/1e9:NaN
 const variable=all[7]>0&&Number.isFinite(all[13])&&Number.isFinite(all[14])?100*(all[13]+all[14])/all[7]:0
 return box('Mô phỏng điểm hòa vốn nhà máy','<div id=breakEven><div class=row><label>Chi phí cố định từ Quản trị (tỷ VND/tháng)<input id=bepFixed type=number min=0 step=any readonly value="'+(Number.isFinite(fixed)?String(fixed):'')+'" oninput="updateBreakEven()"></label><label>Biến phí / doanh thu (%)<input id=bepVariable type=number min=0 max=100 step=0.1 value="'+variable.toFixed(1)+'" oninput="updateBreakEven()"></label></div><div id=bepPlot></div><p class=sub>Định phí lấy toàn bộ thiết lập tháng trong Quản trị. Giả định biến phí thay đổi theo doanh thu. Lương & BH và suất ăn được dùng làm biến phí ban đầu. Anh có thể điều chỉnh giả định.</p></div>')
}
window.updateBreakEven=()=>{
 const f=$('bepFixed')?.valueAsNumber,v=$('bepVariable')?.valueAsNumber/100,plot=$('bepPlot')
 if(!plot)return
 if(!Number.isFinite(f)||!Number.isFinite(v)||f<0||v<0||v>=1){plot.textContent='Biến phí phải từ 0% đến dưới 100% để có điểm hòa vốn hữu hạn.';return}
 const bep=f/(1-v),max=Math.max(10,bep*1.6),ymax=Math.max(max,f+v*max),x=n=>45+640*n/max,y=n=>235-200*n/ymax
 plot.innerHTML='<svg viewBox="0 0 740 285" style="width:100%"><path d="M45 '+y(0)+' L685 '+y(max)+'" fill="none" stroke="#19846e" stroke-width="3"/><path d="M45 '+y(f)+' L685 '+y(f+v*max)+'" fill="none" stroke="#d95551" stroke-width="3"/><path d="M'+x(bep)+' 235 V'+y(bep)+'" stroke="#18364b" stroke-dasharray="5 4"/><circle cx="'+x(bep)+'" cy="'+y(bep)+'" r="5"/><text x="'+x(bep)+'" y="'+(y(bep)-12)+'" text-anchor="middle">BEP '+dec(bep)+' tỷ</text><text x="45" y="255">0</text><text x="650" y="255">'+dec(max)+'</text><text x="280" y="278">Doanh thu (tỷ VND/tháng)</text><text x="50" y="22" fill="#19846e">Doanh thu</text><text x="180" y="22" fill="#d95551">Tổng chi phí</text></svg><strong>Doanh thu hòa vốn '+dec(bep)+' tỷ VND/tháng</strong>'
}
const pendingBCD='Đang dùng Sales Forecast và giá bình quân GMES. Chờ cập nhật API BCD.'
const forecastRule='Ngày đã chốt dùng Production Plan theo Plan Date. Ngày tương lai dùng kế hoạch đã nhập, phần chưa có kế hoạch dùng BCD của tuần đó; tuần chưa có BCD tham chiếu tuần có dữ liệu gần nhất. Trừ Production Plan cả tuần khỏi BCD để tránh cộng trùng. Lũy kế kế hoạch và Prebuild đến D−1 chỉ dùng Production Plan. Chi phí giữ nguyên.'
function wageAudit(rows){
 const money=n=>Number.isFinite(n)?n.toLocaleString('vi-VN',{maximumFractionDigits:2}):'—'
 const groups=new Map()
 for(const r of rows){
  const w=wk(r.d)
  if(!groups.has(w))groups.set(w,[])
  groups.get(w).push(r)
 }
 function line(label,source,items,summary=false){
  let total=0,missing=false
  const cells=[0,1,2].map(i=>{
   const pairs=items.map(r=>r.amounts[i]).filter(Boolean)
   if(!pairs.length)return '<td>—</td>'
   const base=sum(pairs.map(p=>p[0]??0)),extra=sum(pairs.map(p=>p[1]))
   const gap=pairs.some(p=>p[0]==null)
   total+=base+extra
   missing||=gap
   return '<td><b>'+money(base+extra)+(gap?' *':'')+'</b><small>'+money(gap&&!summary?null:base)+' + '+money(extra)+'</small></td>'
  }).join('')
  return '<tr'+(summary?' class="subtotal"':'')+'><th scope=row>'+label+'</th><td>'+source+'</td>'+cells+'<td>'+money(total)+(missing?' *':'')+'</td></tr>'
 }
 const body=Array.from(groups,([w,items])=>items.map(r=>line(short(r.d),r.source,[r])).join('')+line(w.slice(5),'Tổng tuần',items,true)).join('')
 return '<details class=wageAudit><summary>Đối chiếu dự báo chi phí lương theo ngày</summary><p class=sub>VND · Mỗi ô ghi tổng, bên dưới là lương ngày + phát sinh phân bổ. CT và SV theo tháng, TV từ 26 tháng trước đến 25 tháng này. Dấu — ngoài kỳ, * thiếu lương. Tổng chỉ gồm CT, SV và TV.</p><div class=scroll><table><thead><tr><th>Ngày</th><th>Nguồn lương</th><th>Chính thức</th><th>Sinh viên</th><th>Thời vụ</th><th>Tổng 3 nhóm</th></tr></thead><tbody>'+body+line('Cả kỳ','Tổng tháng',rows,true)+'</tbody></table></div></details>'
}
function forecastAudit(rows){
 const fallback=rows.some(r=>!r.actual&&r.source?.qty>0&&!r.source.planned&&!r.source.bcdRate)
 const lines=rows.map(r=>{
  const p=r.source
  const source=r.actual?'Thực tế GMES · Chốt D−1':!p?'Ngày nghỉ':p.planned?'Kế hoạch GMES':p.source?'BCD '+short(p.source):'—'
  const prices=!p?.qty?'—':p.missingQty?'Thiếu giá '+fmt(p.missingQty)+' EA':p.bcdRate?'ST × '+fmt(p.bcdRate)+' đ/phút (BCD)':p.planPriceQty===p.qty?'Production Plan':p.planPriceQty?'GMES + ST':'ST × đơn giá Quản trị'
  return [short(r.d),source,prices+(p?.referenceQty?" · Giá cùng model "+fmt(p.referenceQty)+" EA":""),p?fmt(p.qty):'—',p&&Number.isFinite(p.amount)?fmt(p.amount):'—',Number.isFinite(r.qty)?fmt(r.qty):'—',Number.isFinite(r.amount)?fmt(r.amount):'—']
 })
 return (fallback?'<p class=sub>Chưa nhận được đơn giá tuần BCD. Phần còn lại dùng đơn giá năm trong Quản trị nếu có.</p>':'')+'<details><summary>Đối chiếu dự báo theo ngày</summary><p class=sub>'+forecastRule+'</p><div class=scroll>'+table('Ngày|Nguồn|Giá kế hoạch|Kế hoạch EA|Kế hoạch VND|EA sử dụng|Doanh thu sản xuất VND',lines)+'</div></details>'
}
function outgoingCarry(all){
 const next=day(last(month+'-01'),1).slice(0,7)
 const amount=data['income'+next]?.[0]
 if(simMode!=='forecast'||!Number.isFinite(amount)||amount<=0)return ''
 const profit=Number.isFinite(all[20])?money(all[20])+' − '+money(amount)+' = '+money(all[20]-amount):'—'
 return '<p class=sub>Dự kiến chuyển tháng sau '+money(amount)+' · Tháng '+next.slice(5)+'/'+next.slice(0,4)+' · Lợi nhuận dự kiến sau chuyển kỳ '+profit+'</p>'
}
function report(){
data=readLocal('cost',data)
const controls='<div class=row>'+picker('month','month',month)+'<div id=tabs>'+each(['Lũy kế kế hoạch','Forecast tháng'],(t,i)=>'<button class="'+((simMode==='forecast')===!!i?'primary':'')+'" onclick="simMode=this.value;draw()" value="'+(i?'forecast':'actual')+'">'+t+'</button>')+'</div><button onclick="ledger=null;draw()">Cập nhật</button><button onclick="unit=unit===1?1000000:1;draw()">Đơn vị · '+(unit===1?'VND':'Triệu VND')+' ⇄</button></div>'
if(month+'-01'>today&&simMode==='actual')return controls+'<p>Chưa đến kỳ.</p>'
if(ledgerRange().b<ledgerRange().a)return controls+'<p>Tháng này chưa có ngày sản xuất đã kết thúc (D−1).</p>'
loadLedger()
if(ledger.error&&ledger.bases){
 const cost=accountingCosts(month+'-01',ledgerRange().b,ledger.bases)
 return controls+'<p class=sub>'+ledger.error+'</p>'+box('Tổng chi phí'+(cost.missing?' · Tạm tính':''),cost.total==null?'—':money(cost.total))+forecastAudit(ledger.rows)
}
if(ledger.loading||ledger.error)return controls+'<p class=sub>'+(ledger.error||'Đang tổng hợp NextERP…')+'</p>'
let {weeks,all,b,partial,costGaps,wageRows}=weekly(),labels=['Ngày làm việc','','Sản lượng (EA)','Doanh thu sản xuất','Trừ tiền phế','','Chuyển từ tháng trước','Doanh thu điều chỉnh','Lương CT','Lương SV','Lương TV','Viettech','Lương người nước ngoài','Chi phí lương','Tiền ăn','Bảo hiểm','Chi phí cố định','','Tổng chi phí','Lãi chưa tính chuyển kỳ','Lợi nhuận gồm chuyển kỳ','Biên lợi nhuận','Doanh thu / EA','Chi phí / EA','Lãi / EA','Chi phí / Doanh thu']
function cell(x,i){if(x===0)return '-';if(x==null)return '—';let v=[21,25].includes(i)?dec(Math.abs(x))+'%':i<3||i>21||unit===1?fmt(Math.abs(x)):dec(Math.abs(x)/unit);if(v==='0'||v==='0%')return '-';return x<0?'<span style="color:#bc343d">('+v+')</span>':v}
const order=[0,2,3,4,6,7,8,9,10,11,12,15,13,14,16,18,19,20,21,22,23,24,25]
let rows=order.flatMap(i=>{
 const row=[labels[i],...weeks.map(r=>cell(r.v[i],i)),cell(all[i],i)]
 if(i>=8&&i<=10&&weeks.some(w=>w.extras[i-8])){
  const parts=weeks.map(w=>w.extras[i-8]),total=sum(parts)
  return [row,['↳ Lương ngày trước phát sinh',...weeks.map((w,j)=>cell(w.v[i]==null?null:w.v[i]-parts[j],i)),cell(all[i]==null?null:all[i]-total,i)],['↳ Phát sinh phân bổ',...parts.map(x=>cell(x,i)),cell(total,i)]]
 }
 return [7,18,20].includes(i)?[row,['↳ Δ so với tuần trước',...weeks.map((r,j)=>j&&r.v[i]!=null&&weeks[j-1].v[i]!=null?cell(r.v[i]-weeks[j-1].v[i],i):'—'),'—']]:[row]
})
let html=table('Khoản mục|'+weeks.map(r=>r.w.slice(5)+'<br>'+short(r.start).slice(0,5)+'–'+short(r.end).slice(0,5)).join('|')+'|Tổng tháng',rows).replace(/<tr><td>(Doanh thu điều chỉnh|Chi phí lương|Tổng chi phí|Lợi nhuận gồm chuyển kỳ|↳)/g,'<tr class="subtotal"><td>$1')
const gapInfo=costGaps.length?'<details><summary>Chi phí chưa đủ dữ liệu ('+costGaps.length+')</summary><ul>'+costGaps.map(g=>'<li>'+esc(g)+'</li>').join('')+'</ul></details>':''
if(costGaps.length)for(const i of [18,19,20,21])labels[i]+=' (tạm tính)'
return controls+'<p class=sub>'+range(month+'-01',b)+' · '+all[0]+' / '+monthDays(month).length+' ngày làm việc'+(simMode==='actual'&&month===today.slice(0,7)?' · Chốt D−1':'')+(partial?' · Tạm tính':'')+(ledger.missing?' · '+fmt(ledger.missing)+' EA thiếu giá kế hoạch. Lợi nhuận tạm tính theo phần đã có giá.':'')+'</p>'+gapInfo+'<div class=cards>'+each([7,18,20,21],i=>'<article><b>'+labels[i]+'</b><strong>'+(all[i]==null?'—':i===21?cell(all[i],i):money(all[i]))+'</strong><small>'+([18,20].includes(i)&&Number.isFinite(data[month]?.[i===18?2:3])?'Kế hoạch '+money(data[month][i===18?2:3]):'Tháng '+month.slice(5))+'</small></article>')+'</div>'+prebuildHTML(ledger.prebuild,simMode==='forecast')+outgoingCarry(all)+(simMode==='forecast'?(ledger.legacy?'<p class=sub>'+pendingBCD+'</p>':priceWarning(ledger.rows)+forecastAudit(ledger.rows))+wageAudit(wageRows):'')+box('Biến động theo tuần',hist(weeks))+profitAnalysis(all)+breakEven(all)+'<br>'+box('<span class=row> Lợi nhuận · '+month+'<button class=primary onclick="downloadReport()">↓ Tải ảnh PNG</button></span>','<p class=sub>VND/EA · CT & SV theo tháng · TV từ 26 tháng trước đến 25 tháng này · Suất ăn từ 21 tháng trước đến 20 tháng này</p><div class=ledger>'+html+'</div>')}
let tvObserver,tvFrame
function showBoardTV(){
 const screen=$('screen')
 if(!screen.querySelector('#tvTitle')){
  screen.innerHTML='<b id="tvTitle"></b><span id="tvPeriod"></span><div><button onclick="stopTV()">Thoát</button></div>'
 }
 $('tvTitle').textContent='IL-SUNG TECH · Tổng quan'
 $('tvPeriod').textContent=$('tower').querySelector('.tdate').textContent
 $('tower').querySelectorAll('[data-index]').forEach(el=>el.hidden=false)
}
function fitTaskTV(){
 const main=document.querySelector('main')
 if(!document.body.classList.contains('tvTask'))return
 const top=$('screen').offsetHeight
 const height=innerHeight-top-2
 const scale=Math.min(innerWidth/Math.max(main.offsetWidth,main.scrollWidth),height/Math.max(1,main.offsetHeight,main.scrollHeight))
 main.style.setProperty('--tv-top',top+'px')
 main.style.setProperty('--tv-scale',String(scale))
}
function showTV(){
 if(document.body.classList.contains('tvBoard'))return showBoardTV()
 const screen=$('screen')
 if(!screen.firstChild){
  screen.innerHTML='<b id="tvTitle"></b><span id="tvPeriod"></span><button onclick="stopTV()">Thoát</button>'
  tvObserver=new ResizeObserver(()=>{
   cancelAnimationFrame(tvFrame)
   tvFrame=requestAnimationFrame(fitTaskTV)
  })
  tvObserver.observe(document.querySelector('main'))
  tvObserver.observe(screen)
 }
 document.body.dataset.tvPage=page
 $('tvTitle').textContent='IL-SUNG TECH · '+names[page]
 $('tvPeriod').textContent=$('source').textContent
 fitTaskTV()
}
let tvOrigin=0,tvScroll=[]
function startTV(){
if(!authorized||!$('screen').hidden)return
tvOrigin=scrollY
const roots=[document.querySelector('main'),$('live').shadowRoot,$('autoPlan')?.querySelector('section')?.shadowRoot]
tvScroll=roots.flatMap(root=>root?[...root.querySelectorAll('.scroll,.mhscroll,.oqcColumns,.lossPlot')]:[])
 .map(el=>({el,x:el.scrollLeft,y:el.scrollTop,end:el.scrollWidth>el.clientWidth&&el.scrollWidth-el.clientWidth-el.scrollLeft<3}))
document.body.classList.add($('tower')?'tvBoard':'tvTask')
scrollTo(0,0);$('screen').hidden=false;document.body.classList.add('tv');showTV();document.documentElement.requestFullscreen?.().catch(()=>{})}
function stopTV(){
 if(document.body.classList.contains('tvBoard')){
  document.body.classList.remove('tvBoard')
  document.querySelectorAll('#tower [data-index]').forEach(el=>el.hidden=false)
 }
 tvObserver?.disconnect()
 cancelAnimationFrame(tvFrame)
 delete document.body.dataset.tvPage
 const main=document.querySelector('main')
 main.style.removeProperty('--tv-scale')
 main.style.removeProperty('--tv-top')
 document.body.classList.remove('tvTask')
 const saved=tvScroll
 tvScroll=[]
 requestAnimationFrame(()=>{
  if(!$('screen').hidden)return
  for(const {el,x,y,end} of saved)if(el.isConnected)el.scrollTo(end?el.scrollWidth:x,y)
  scrollTo(0,tvOrigin)
 })
 $('screen').hidden=true;$('screen').replaceChildren();document.body.classList.remove('tv');if(document.fullscreenElement)document.exitFullscreen()}
window.onresize=()=>{if(!$('screen').hidden)showTV()}
document.onkeydown=e=>{if(!$('screen').hidden){if(e.key==='Escape')stopTV()}}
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
 return '<form novalidate onsubmit="event.preventDefault();saveAmounts(this)" oninput="this.querySelector(\'output\').textContent=\'Chưa lưu thay đổi\'" data-key="'+k+'">'+each(labels,(x,i)=>(i===7?'<h3>Lương phát sinh trong tháng</h3><p class=sub>Tiền thưởng và phụ cấp được cộng vào lương từng nhóm theo ngày phân bổ. Để trống nếu không phát sinh.</p>':'')+'<label>'+x+(i===0&&x.startsWith('Số ngày')?'<input type=number readonly required min=1 max=31 value="'+values[i]+'">':k.includes('-W')&&i>0?'<input type="number" min="0" '+(i===1?'step="1"':'max="24" step="any"')+' value="'+(values[i]??'')+'">':moneyInput(values[i],x.startsWith('Lợi')))+'</label>')+'<button class=primary>Lưu thay đổi</button> <output role=status style="display:block;margin-top:10px"></output></form>'
}
function saveAmounts(f){
 const k=f.dataset.key,msg=f.querySelector('output'),v=[]
 msg.style.color='#a42c21'
 for(const [i,input] of Array.from(f.querySelectorAll('input')).entries()){
 const raw=input.value.trim()
 if(k.includes('-W')&&i>0){
  const n=input.valueAsNumber
  if(!raw&&!input.validity.badInput&&Array.from(f.querySelectorAll('input')).slice(1).every(x=>!x.value&&!x.validity.badInput))continue
  if(!Number.isFinite(n)||n<0||(i===1?!Number.isSafeInteger(n):n>24)){
   msg.textContent='Kiểm tra '+input.parentNode.textContent;input.focus();return
  }
  v.push(n);continue
 }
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
 f.querySelectorAll('input').forEach((x,i)=>x.value=x.type==='number'?(v[i]??''):v[i].toLocaleString('en-US'))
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
// ISO Thursday belongs to the month containing at least four calendar days.
function viettechDays(d){
 const thu=day(d,4-(new Date(d).getUTCDay()||7))
 const days=weekDays(d).filter(x=>x.slice(0,7)===thu.slice(0,7))
 return days.length?days:[thu]
}
function calendarForm(m){
 const list=dates(m+'-01',last(m+'-01'))
 const rows=list.map(d=>{
  const amount=data['holiday'+d]?.[0],type=amount!=null?'holiday':working(d)?'work':'off'
  const label=['CN','T2','T3','T4','T5','T6','T7'][new Date(d).getUTCDay()]+' '+d.slice(-2)
  return `<label data-date="${d}" data-kind="${type}">${label}<select aria-label="Lịch ${d}">${[['work','Đi làm'],['off','Nghỉ'],['holiday','Lễ hưởng lương']].map(([v,t])=>`<option value="${v}" ${v===type?'selected':''}>${t}</option>`).join('')}</select></label>`
 }).join('')
 const fields=list.map(d=>{
  const amount=data['holiday'+d]?.[0],actual=data[d]?.[0]
  return `<div data-pay="${d}" ${amount==null?'hidden':''}><label>Lương CT ngày lễ ${short(d)} (VND)<input type=number min=0 step=any required ${amount==null?'disabled':''} value="${amount??actual??''}"></label>${actual!=null?'<small>Đã nhập CT '+fmt(actual)+' đ. Web dùng số thực nhập thay cho dự toán lễ.</small>':''}</div>`
 }).join('')
 return `<form class=payCalendar data-month="${m}" onsubmit="event.preventDefault();saveCalendar(this)" onchange="countCalendar(this)"><div class=dayChoices>${rows}</div>${fields}<p class=sub>Ngày lễ không làm mốc dự báo. Không nhập trùng tiền lễ vào lương phát sinh tháng.</p><button class=primary>Lưu lịch</button> <output>${monthDays(m).length} ngày làm việc</output></form>`
}
function countCalendar(f){
 for(const select of f.querySelectorAll('select')){
  const row=select.parentElement
  row.dataset.kind=select.value
  const field=f.querySelector('[data-pay="'+row.dataset.date+'"]')
  field.hidden=field.querySelector('input').disabled=select.value!=='holiday'
 }
 f.querySelector('output').textContent=f.querySelectorAll('[data-kind=work]').length+' ngày làm việc · Chưa lưu'
}
function saveCalendar(f){
 const m=f.dataset.month,days=[],next={...data},out=f.querySelector('output')
 for(const select of f.querySelectorAll('select')){
  const d=select.parentElement.dataset.date
  if(select.value==='work')days.push(+d.slice(-2))
  if(select.value==='holiday'){
   const amount=f.querySelector('[data-pay="'+d+'"] input').valueAsNumber
   if(!Number.isFinite(amount)||amount<0){out.textContent='Kiểm tra lương lễ '+short(d);return}
   next['holiday'+d]=[amount]
  }else delete next['holiday'+d]
 }
 if(!days.length){out.textContent='Chọn ít nhất một ngày làm việc.';return}
 next['calendar'+m]=days
 saveLocal('cost',next)
 data=next
 delete f.dataset.financeEdit
 resetOverview()
 document.querySelector('form[data-key="'+m+'"] input').value=days.length
 refreshRegister()
 out.textContent='✓ Đã lưu '+days.length+' ngày làm việc'
}
function allocation(d){
 return working(d)?1/monthDays(d.slice(0,7)).length:0
}
window.dayTeam=d=>{
 const keys=Object.keys(data).filter(k=>/^shift20\d\d-W\d\d$/.test(k)&&k.slice(5)<=wk(d)).sort()
 return keys.length?(data[keys.at(-1)][0]===1?'C':'A'):'A'
}
window.saveShiftWeek=f=>{
 putPlan('shift'+week,[+f.querySelector('select').value])
 resetOverview()
 f.querySelector('output').textContent='Đã lưu lịch ca'
}
function shiftWeekForm(){
 const jan=week.slice(0,4)+'-01-04',mon=day(jan,1-(new Date(jan).getUTCDay()||7)+7*(+week.slice(-2)-1))
 const team=window.dayTeam(mon)
 return box('Lịch ca theo tuần',picker('week','week',week)+'<form onsubmit="event.preventDefault();saveShiftWeek(this)"><label>Ca làm ngày<select><option value=0 '+(team==='A'?'selected':'')+'>Ca A ngày · Ca C đêm</option><option value=1 '+(team==='C'?'selected':'')+'>Ca C ngày · Ca A đêm</option></select></label><button>Lưu lịch ca</button><output></output></form><p class=sub>Áp dụng từ tuần chọn đến khi có thiết lập mới. Chọn từng tuần đổi ca để giữ đúng lịch sử.</p>')
}
function entry(){

 return '<article><div id=register>'+costRegister().html+'</div></article><br>'+upload()+'<p class=sub id=msg>Đơn vị VND · Lưu trên trình duyệt này.</p><div class=grid>'+
 box('Lương hằng ngày',picker('date','date',date)+'<p class=tag>Kỳ CT & SV '+date.slice(0,7)+' · Kỳ TV '+period(date)+'</p>'+paySummary(date)+'<button onclick="manualPay(date)">Nhập tay lương và giờ công</button>')+
 shiftWeekForm()+box('Viettech theo tuần',picker('week','week',week)+form(week,['Tổng chi phí Viettech','Số máy auto','Giờ chạy mỗi máy/ngày'],data[week]||[''])+'<p class=sub>Giờ auto = số máy × giờ mỗi ngày làm việc. Nhập 0 nếu không chạy máy. Chi phí tuần được tính trọn cho tháng có ít nhất 4 ngày lịch trong tuần.</p>')+
 box('Lịch làm việc',picker('month','month',month)+'<p class=sub>Mặc định T2–T7. Chọn các ngày làm việc để phân bổ chi phí tháng và Viettech.</p>'+calendarForm(month))+box('Thiết lập tháng · '+month,'<p class=sub>Số ngày phân bổ lấy từ lịch đã lưu.</p>'+form(month,['Số ngày làm việc để phân bổ','Chi phí cố định (đã gồm mua hàng)','Kế hoạch chi phí','Lợi nhuận kế hoạch','Lương người nước ngoài','Bảo hiểm','Chi phí suất ăn cả tháng','Lương chính thức phát sinh','Lương sinh viên phát sinh','Lương thời vụ phát sinh'],monthlyCosts(month)))+'</div>'
}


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
function balance(d){
let plus=0,minus=0,n=0,N=0,opening=17800
for(let x=first(d);x<=last(d);x=day(x,1))if(working(x)){N++;if(x<=d){n++;plus+=Math.round(730+195*Math.sin(index(x)));minus+=Math.round(820+230*Math.cos(index(x)))}}
return [opening+plus-minus,n?opening+Math.round((plus-minus)*N/n):null,plus,minus,opening]}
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
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
let historyST=[],actionDate=today,standardDate=first(today)
function lookup(m,d){
return historyST.filter(x=>x.m===m&&x.d<=d).sort((a,b)=>a.d.localeCompare(b.d)).at(-1)?.v??null}
function commitST(rows,d){
if(!admin)return
let edits=rows.map(([m,v])=>({m,v,d,old:lookup(m,d),at:new Date().toISOString()})).filter(x=>x.old!==x.v||!historyST.some(y=>y.m===x.m&&y.d<=d))
const updated=historyST.concat(edits);saveLocal('st',updated);historyST=updated;resetOverview();draw();$('stmsg').textContent='Đã lưu '+edits.length+' thay đổi từ '+short(d)}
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
function shifts(d){
let prev=day(d,-1),h=d===today?(Date.now()-3600000-Date.parse(d))/3600000:24
function value(x,t,i,type){
if(!working(x))return null
let base=stats(x,x).oq
return Math.max(0,base*(1+.42*Math.sin(index(x)*1.7+i*2+type+t)))}
return [seq(Math.ceil(h)).map(i=>[timeAt(i)+'–'+timeAt(Math.min(i+1,h)),value(d,i,0,0),value(prev,i,0,0)]),models.map((m,i)=>[m,stats(d,d).q[i],stats(prev,prev).q[i]]),lines.map((s,i)=>[s,value(d,0,i,2),value(prev,0,i,2)])]}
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
 document.querySelectorAll('#nav button').forEach((b,i)=>{b.title=b.querySelector('.wideName')?.textContent||b.textContent;b.setAttribute('aria-label',b.title)})
 document.querySelectorAll('#app article').forEach((el,i)=>{
 if(el.closest('#tower'))return
 if(el.classList.contains('qualityTrend')){el.querySelector(':scope > .zoomBtn')?.remove();return}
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
const routes=['overview','simulation','top','quality','pending','people','costs','standards','action','analysis','production-auto']
const isSample=()=>([0,2,8].includes(page)&&sample)
function readLocal(key,fallback){
 const synced=financeSync.read(key)
 if(synced)return synced
 try{
 const value=JSON.parse(localStorage.getItem(userKey+key))
 if(key==='cost'&&value&&Object.values(value).every(a=>Array.isArray(a)&&a.every(Number.isFinite)))return value
 if(key==='st'&&Array.isArray(value)&&value.every(r=>typeof r.m==='string'&&/^20\d\d-\d\d-\d\d$/.test(r.d)&&Number.isFinite(r.v)&&(r.old==null||Number.isFinite(r.old))))return value
 }catch{}
 return fallback
}
function saveLocal(key,value){
 if(!authorized||!admin)throw Error('admin')
 if(financeSync.save(key,value))return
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
 board.details=false;sample=false;page=i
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
 board.details=false;sample=false;draw()
}
window.addEventListener('hashchange',route)
window.lockDashboard=()=>{
 financeSync.stop()
 refreshOperations=null;operationsDay=null;availableReports=[]
 authorized=false;admin=false;adminTab=0
 stopAutoPlan();board.stop();stopAnalysis();document.body.classList.remove('tower')
 document.body.classList.add('locked')
 if(!$('screen').hidden)stopTV()
 if($('pop').open)$('pop').close()
 $('screen').replaceChildren();$('pop').replaceChildren();$('app').replaceChildren()
 $('live').hidden=false
 $('live').shadowRoot.getElementById('filters').hidden=true
 $('crumb').textContent='Executive Dashboard'
 planMonth='';data={};historyST=[];payResult='';realModels=[];daysView=[];datesView=[];window.parts=window.sal=window.oldData=null;userKey='';resetOverview()
}
window.openDashboard=(id,read,loaded,show,target,growth,canEdit,remote,rpc)=>{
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
 financeSync.start(remote,rpc)
 }
 authorized=true
 document.body.classList.remove('locked')
 realModels=[...new Set(loaded.rows.map(x=>x.model).filter(Boolean))]
 resetOverview()
 if(!firstOpen)financeSync.accept(remote,rpc)
 if(firstOpen)route()
 else if(page===2||page===8)show(page===2?'production':'action')
 else if(page===0)draw()
}
let operationsDay=null,availableReports=[],refreshOperations=null
function drawSection(){
 const opsReport=operations.reports[page-3]
 const liveArea=(page===2||page===8)&&!sample
 $('live').hidden=!liveArea
 const sim=isSample()
 $('source').classList.toggle('simulation',sim)
 const syncState=[0,6,7,9].includes(page)?financeSync.source():''
 $('source').textContent=sim?'Mô phỏng · Số liệu mẫu':/^(Mất kết nối|Bản nháp)/.test(syncState)?syncState:page===0&&mode===2?'Thiết lập tháng':''
 $('source').style.display=$('source').textContent?'':'none'
 const toggle=[0,8].includes(page)?'<div id=switches>'+(page===0&&!sim?'<button onclick="resetOverview();draw()">Cập nhật</button>':'')+'<button onclick="sample='+(!sim)+';if(mode===1||mode===2)mode=0;draw()">'+(sim?'Xem dữ liệu thực':'Xem mô phỏng')+'</button></div>':''
 const head='<div class=row><h1>'+['Tổng quan điều hành',...names.slice(1)][page]+'</h1>'+toggle+'</div>'
 if(page===10){refreshOperations=null;mountAutoPlan(head);return}
 if(page===9){refreshOperations=null;mountAnalysis(head);return}
 if(page===0&&!board.details&&mode!==1&&mode!==2){
   board.mount(toggle)
   return
 }
 $('app').innerHTML=(page===0?'<button onclick="board.back()">← Tổng quan</button>':'')+head+(opsReport?'<div id=operationsLiveReport></div>':liveArea?'':[overview,report,production,null,null,null,adminPage,adminPage,actions][page]())
 refreshOperations=null
 if(opsReport)refreshOperations=window.mountOperationsLive($('operationsLiveReport'),opsReport,api,operationsDay||today,{
  today,currentDay:nowDay,onDate:day=>{operationsDay=day===nowDay()?null:day},available:operations.supports(availableReports,opsReport),onReady:decorate
 })
 if(page===1)requestAnimationFrame(()=>window.updateBreakEven())
 if(liveArea)showProduction(page===2?'production':'action')
}

let snapshot=null, revision=0
function resetOverview(){revision++;snapshot=null;ledger=null}
function selected(){
 const a=[first(today),first(today),first(today),today,day(today,-1),start][mode]
 const b=[day(today,-1),last(today),last(today),today,day(today,-1),end][mode]
 const w=a===b?day(a,-1):prior(b)
 return {a,b,u:a===b?w:first(a)===a?first(w):prior(a),w}
}
function periodTabs(){
 const row='<div id=tabs>'+each(tabs,(t,i)=>'<button class="'+(i===mode?'primary':'')+'" onclick="mode='+i+';if(mode===1||mode===2)sample=false;draw()">'+t+'</button>')+'</div>'
 return row+(mode===5?rangeForm():'')
}
function rangeForm(){
 return '<form class=row onsubmit="event.preventDefault();applyRange(this)"><label>Từ ngày<input type=date name=from min="2020-01-01" max="'+today+'" required value="'+start+'"></label><label>Đến ngày<input type=date name=until min="2020-01-01" max="'+today+'" required value="'+end+'"></label><button class=primary>Áp dụng</button></form>'
}
function applyRange(f){
 const a=f.elements.from.value,b=f.elements.until.value
 if(a>b||index(b)-index(a)>=62){alert('Chọn khoảng ngày hợp lệ, tối đa 62 ngày.');return}
 start=a;end=b;draw()
}
function dates(a,b){return seq(index(b)-index(a)+1).map(i=>day(a,i))}
async function reportPlanRange(a,b,id){
 const result=await planRevenueRows(a,b,()=>id===revision)
 if(id!==revision||!result)return null
 return {amount:sum(result.rows.map(r=>r.amount)),qty:sum(result.rows.map(r=>r.qty)),
 missing:result.missing,daily:result.rows.map(r=>({date:r.d,amount:r.amount}))}
}
async function reportRange(a,b,id){
 const reports=[],rangeDays=dates(a,b)
 const monthly=a===first(b)&&a!==b
 const slots=monthly?[b]:rangeDays
 let cursor=0
 async function worker(){
  while(cursor<slots.length){
   const d=slots[cursor++]
   if(id!==revision)return
   const {revenue}=await api(d,false,{report:'revenue',period:monthly?'month':'day'})
   if(!Number.isFinite(revenue.amount))throw Error('revenue')
   reports.push({d,...revenue})
  }
 }
 await Promise.all(Array.from({length:Math.min(4,slots.length)},worker))
 if(id!==revision)return null
 reports.sort((a,b)=>a.d.localeCompare(b.d))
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
 if(availableReports.length)operations.summary(api,availableReports,b).then(reports=>{
  if(!authorized||id!==revision)return
  snapshot.reports=reports
  if(page===0&&!sample&&focusPanel<0&&!$('pop').open&&!document.activeElement.matches('#app input, #app select'))draw()
 })
 const priorDay=await window.previousPlannedDay?.(b,api)
 const checkLines=(priorDay?get(priorDay):Promise.resolve(null)).then(async prior=>{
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
 let cursor=0
 async function worker(){
  while(cursor<days.length){
   const d=days[cursor++]
   if(id!==revision||!authorized)return
   if(snapshot.days.has(d))continue
   const result=await api(d).catch(()=>null)
   if(id!==revision)return
   if(result)snapshot.days.set(d,result)
  }
 }
 await Promise.all(Array.from({length:Math.min(4,days.length)},worker))
 await checkLines
 if(id!==revision)return
 snapshot.loading=false
 if(!snapshot.period&&a!==b&&dates(a,b).every(d=>snapshot.days.has(d))){
 snapshot.period={output:sum(dates(a,b).map(d=>snapshot.days.get(d).kpi?.output||0))}
 }
 if(page===0&&mode!==2&&!sample&&focusPanel<0&&!$('pop').open&&!document.activeElement.matches('#app form input'))draw()
}
// Never use a sample payroll, price, or budget to calculate a live result.
function projectDays(a,b,weeks,outputs,actual=new Map()){
 const available=weeks.filter(w=>w?.days.some(x=>Number.isFinite(x.qty)))
 const cells=available.flatMap(w=>w.days.map(x=>({...x,draft:w.draft})))
 const refs=Object.keys(data).filter(d=>/^\d{4}-\d\d-\d\d$/.test(d)&&working(d)&&Array.isArray(data[d])&&data[d].slice(0,3).length===3&&data[d].slice(0,3).every(Number.isFinite)).sort()
 return dates(a,b).map(d=>{
 const distance=x=>Math.abs(index(d)-index(x.day))
 const source=cells.find(x=>x.day===d)??cells.filter(x=>Number.isFinite(x.qty)&&distance(x)%7===0).sort((x,y)=>distance(x)-distance(y)||x.day.localeCompare(y.day))[0]
 const qty=actual.get(d)?.qty??source?.qty??null
 const ref=refs.findLast(x=>x<d)
 const base=data[d]??(!working(d)?[0,0,0]:ref?data[ref].slice(0,3):null)
 return {d,source,qty,offDay:!working(d),base,ref:data[d]?d:working(d)?ref:null}
 })
}
// Cumulative rounding preserves the exact weekly EA total.
function splitEA(total,weights){
 const sum=weights.reduce((a,b)=>a+b,0)
 let cumulative=0,used=0
 return weights.map(w=>{
  cumulative+=w
  const next=sum?Math.round(total*cumulative/sum):0
  const qty=next-used
  used=next
  return qty
 })
}
function forecastModel(value){
 return String(value??'').replace(/\s+/g,'').toUpperCase()
}
function planPrices(orders){
 const models=new Map()
 for(const {model:name,day,price,qty} of orders){
  const model=forecastModel(name)
  if(!model||!Number.isFinite(price)||price<=0||!(qty>0))continue
  if(!models.has(model))models.set(model,new Map())
  const byDay=models.get(model),entry=byDay.get(day)??{qty:0,value:0}
  entry.qty+=qty
  entry.value+=qty*price
  byDay.set(day,entry)
 }
 return (model,d)=>{
  const byDay=models.get(forecastModel(model))
  if(!byDay)return null
  const date=[...byDay.keys()].filter(x=>x<=d&&x.slice(0,4)===d.slice(0,4)).sort().at(-1)
  const entry=byDay.get(date)
  return entry?entry.value/entry.qty:null
 }
}
function bcdWeek({days,source,bcd,orders,bcdRate},working,standard,rate,reference=planPrices(orders)){
 const models=new Map(),fixed=new Set(orders.map(r=>r.day))
 const rows=days.map(day=>({day,source,planned:fixed.has(day),qty:0,amount:0,missingQty:0,issues:[],planPriceQty:0}))
 const open=days.map(d=>!fixed.has(d)&&working(d))
 for(const r of bcd){
  const model=forecastModel(r.model)
  const entry=models.get(model)??{model,qty:0,minutes:0,complete:true,weights:days.map(()=>0)}
  entry.qty+=r.qty
  if(r.st>0)entry.minutes+=r.qty*r.st
  else entry.complete=false
  entry.weights=entry.weights.map((v,i)=>v+r.weights[i])
  models.set(model,entry)
 }
 function add(row,model,qty,price){
  if(!qty)return
  row.qty+=qty
  if(row.planned&&!(Number.isFinite(price)&&price>0)){
   price=reference(model,row.day)
   if(price>0)row.referenceQty=(row.referenceQty||0)+qty
  }
  if(Number.isFinite(price)&&price>0)row.planPriceQty+=qty
  else{
   const m=models.get(model)
   const st=m?.complete?m.minutes/(m.sourceQty??m.qty):standard(model,row.day)
   const year=row.day.slice(0,4)
   const useBCD=!row.planned&&Number.isFinite(bcdRate)&&bcdRate>0
   const unit=useBCD?bcdRate:rate(year)
   if(useBCD)row.bcdRate=bcdRate
   if(!(st>0&&unit>0))row.issues.push({model:model||'(chưa rõ model)',qty,year,stMissing:!(st>0),rateMissing:!(unit>0)})
   price=st*unit
  }
  if(Number.isFinite(price)&&price>0)row.amount+=qty*price
  else row.missingQty+=qty
 }
 const booked=new Map()
 for(const order of orders){
  const model=forecastModel(order.model)
  add(rows[days.indexOf(order.day)],model,order.qty,order.price)
  booked.set(model,(booked.get(model)||0)+order.qty)
 }
 const list=[...models.values()]
 // Confirmed daily BCD is authoritative, including explicit zero and cross-month dates.
 const exactDaily=source===days[0]&&list.length>0&&list.every(m=>m.weights.every(Number.isFinite)&&m.weights.reduce((a,b)=>a+b,0)===m.qty)
 if(exactDaily){
  for(const m of list)m.weights.forEach((qty,i)=>{
   if(!fixed.has(days[i]))add(rows[i],m.model,qty)
  })
  for(const r of rows)r.amount=Math.round(r.amount)
  return {days:rows,source}
 }
 // Scale the full source week before deducting target GMES orders.
 if(source&&source!==days[0]){
  const sourceDays=days.filter((_,i)=>working(new Date(Date.parse(source)+i*86400000).toISOString().slice(0,10))).length
  const targetDays=days.filter(working).length
  if(!sourceDays)source=null
  let total=0,assigned=0
  for(const m of list){
   total+=m.qty
   const scaled=sourceDays?Math.round(total*targetDays/sourceDays):0
   m.sourceQty=m.qty
   m.qty=scaled-assigned
   assigned=scaled
  }
 }
 const remain=Math.max(0,list.reduce((n,m)=>n+m.qty,0)-orders.reduce((n,r)=>n+r.qty,0))
 // Unmatched or overbooked models still consume the factory's weekly quota.
 const remaining=splitEA(remain,list.map(m=>Math.max(0,m.qty-(booked.get(m.model)||0))))
 // Split the remaining EA by open workdays across calendar months first.
 // Cumulative rounding keeps both the factory total and every model intact.
 const months=[...new Set(days.map(d=>d.slice(0,7)))]
 const masks=months.map(month=>days.map((d,i)=>open[i]&&d.startsWith(month)))
 const counts=masks.map(mask=>mask.filter(Boolean).length)
 let allocated=0,previous=months.map(()=>0)
 list.forEach((m,j)=>{
  allocated+=remaining[j]
  const totals=splitEA(allocated,counts)
  masks.forEach((mask,k)=>{
   const weights=m.weights.map((w,i)=>mask[i]?w:0)
   const parts=splitEA(totals[k]-previous[k],weights.some(Boolean)?weights:mask.map(Number))
   parts.forEach((qty,i)=>add(rows[i],m.model,qty))
  })
  previous=totals
 })
 for(const r of rows){
  if(!source&&!r.planned&&working(r.day))r.qty=null
  r.amount=r.qty==null?null:Math.round(r.amount)
 }
 return {days:rows,source}
}
function missingModels(rows){
 const groups=new Map()
 for(const r of rows){
  if(r.actual)continue
  for(const issue of r.source?.issues??[]){
   const key=JSON.stringify([issue.model,issue.year])
   const item=groups.get(key)??{...issue,qty:0}
   item.qty+=issue.qty
   item.stMissing ||= issue.stMissing
   item.rateMissing ||= issue.rateMissing
   groups.set(key,item)
  }
 }
 return [...groups.values()].sort((a,b)=>b.qty-a.qty||a.model.localeCompare(b.model))
}
function priceWarning(rows){
 const items=missingModels(rows)
 if(!items.length)return ''
 const lines=items.map(x=>[esc(x.model),fmt(x.qty),[x.stMissing?'ST (phút/EA)':'',x.rateMissing?'Đơn giá gia công '+x.year+' (VND/phút)':''].filter(Boolean).join(' · ')])
 const links=admin?'<button onclick="adminTab=1;go(6)">Đơn giá gia công</button> <button onclick="go(7)">ST model</button>':''
 return '<article><b>Model thiếu giá · '+fmt(sum(items.map(x=>x.qty)))+' EA</b><p>Doanh thu và lợi nhuận tạm tính. Sản lượng vẫn gồm các EA bên dưới, doanh thu chưa tính phần này. Chi phí giữ nguyên.</p><div class=scroll>'+table('Model|EA chưa tính giá|Cần bổ sung trong Quản trị',lines)+'</div>'+links+'</article>'
}
function dashboardWeek(raw,reference){
 if(!raw?.bcd)return raw
 const week=bcdWeek(raw,working,(model,d)=>historyST.filter(x=>forecastModel(x.m)===model&&x.d<=d).sort((a,b)=>a.d.localeCompare(b.d)).at(-1)?.v,y=>data['processing'+y]?.[0],reference)
 week.total=week.days.every(r=>r.qty!=null)?week.days.reduce((n,r)=>n+r.qty,0):null
 return week
}
if(typeof window!=="undefined")window.dashboardWeek=dashboardWeek
function planActuals(rawWeeks,a,through,today){
 const actual=new Map()
 for(const week of rawWeeks){
  if(!Array.isArray(week.actuals)||week.actuals.length!==7)throw Error('Thiếu dữ liệu Production Plan.')
  for(const [i,{day:d,qty,amount,missing}] of week.actuals.entries()){
   if(d!==week.days[i]||![qty,amount,missing].every(n=>Number.isFinite(n)&&n>=0))throw Error('Production Plan không hợp lệ.')
   if(d>=a&&d<=through)actual.set(d,{qty,amount,missing})
  }
 }
 return actual
}
async function fetchForecast(a,b,valid,includeBCD=true){
 const initial=(await api(a,true,{report:'forecast'})).forecast
 if(!valid())return
 if(!initial?.bcd)throw Error('Thiếu dữ liệu Production Plan.')

 const probes=[...new Set(dates(a,b).map(d=>day(d,-((new Date(d).getUTCDay()+6)%7))))]
 const actualThrough=b
 const getWeek=async d=>{
  const raw=d===probes[0]?initial:(await api(d,true,{report:'forecast'})).forecast
  if(!raw?.bcd)throw Error('BCD')
  return raw
 }
 const rawWeeks=await Promise.all(probes.map(getWeek))
 if(!valid())return
 const reference=planPrices(rawWeeks.flatMap(w=>w.orders))
 const weeks=rawWeeks.map(raw=>{
  const plan=dashboardWeek({...raw,bcd:[],source:raw.days[0]},reference)
  if(!includeBCD)return plan
  const forecast=dashboardWeek(raw,reference)
  return {...forecast,days:forecast.days.map((r,i)=>r.day<today?plan.days[i]:r)}
 })
 const booked={rows:[],missing:0}
 const actual=new Map()
 const outputs=Object.fromEntries([...actual].map(([d,r])=>[d,r.qty]))
 const fc={weeks,outputs,actual,actualThrough,productionDay:today,planMonth:true}
 const rows=forecastRows(projectDays(a,b,weeks,outputs,actual),fc)
 fc.missing=booked.missing
 return fc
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
 const rows=fc?projectDays(a,b,fc.weeks,fc.outputs,fc.actual):[]
 const bases=new Map(rows.map(r=>[r.d,r.base]))
 const costs=accountingCosts(a,b,bases)
 snapshot.projected=costs
 const revenueRows=fc?forecastRows(rows,fc):[]
 const qty=revenueRows.length&&revenueRows.every(r=>r.qty!=null)?sum(revenueRows.map(r=>r.qty)):null
 const forecastRevenue=revenueRows.length&&revenueRows.every(r=>Number.isFinite(r.amount))?sum(revenueRows.map(r=>r.amount)):null
 const adj=revenueFor(a,b,forecastRevenue),rev=adj.total
 const cost=qty==null?null:costs.total
 const partialPrice=fc?.missing||revenueRows.some(r=>!r.actual&&r.source?.missingQty)
 const profit=cost!=null&&rev!=null&&!costs.missing&&(!partialPrice||forecastRevenue>0)?rev-cost:null
 const notes=[qty==null?'Chờ sản lượng':fmt(qty)+' EA · NextERP',costs.missing?'Chưa đủ chi phí':'Gồm lương dự báo','Sau chi phí','Trên doanh thu']
 const amounts=[rev,cost,profit,profit!=null&&rev>0?profit/rev*100:null]
 let html=periodTabs()+'<p class=sub>'+range(a,b)+'　·　'+(fc?.legacy?'Sales Forecast':'BCD')+' · VND'+(partialPrice?' · Tạm tính':'')+(fc?.missing?' · '+fmt(fc.missing)+' EA thiếu giá GMES':'')+'</p>'
 html+='<div class=cards>'+each(['Doanh thu','Chi phí','Lợi nhuận','Biên lợi nhuận'],(t,i)=>'<article><b>'+t+'</b><strong>'+(amounts[i]==null?'—':i===3?rate(amounts[i]):money(amounts[i]))+'</strong><small>'+notes[i]+'</small></article>')+'</div>'
 const status=snapshot.loading?'Đang tải dự báo NextERP…':snapshot.error?'Không tải được dữ liệu NextERP. Bấm Cập nhật để thử lại.':qty==null?'Thiếu BCD và kế hoạch GMES.':null
 if(status)return html+'<div class="grid ops">'+box('BCD',status)+'</div>'
 html+=priceWarning(revenueRows)
 const info=fc?.legacy?pendingBCD:forecastRule+(forecastRevenue==null?' Chưa đủ đơn giá theo model hoặc sản lượng.':'')
 const costsInfo=costs.missing?'<p>Chưa đủ dữ liệu · '+costs.gaps.map(esc).join(' · ')+'</p>':''
 html+='<div class=grid>'+box('Doanh thu dự báo',info)+box('Chi phí dự báo','<p>Ngày thiếu lương CT/SV/TV dùng mức của ngày làm việc gần nhất đã nhập trước đó, kể cả cùng tuần. Mức lương giữ nguyên theo ngày, không điều chỉnh theo sản lượng.</p>'+costsInfo+(cost==null?'Chưa nhập chi phí':costChart(costs.cost,[],rev)))+'</div>'
 return html
}
function costsFor(a,b,bases=null,accounting=false){
 const salary=[0,0,0,0,0],cost=[0,0,0,0],extras=[0,0]
 const gaps=new Set()
 let recorded=false
 for(const d of dates(a,b)){
 const m=d.slice(0,7),plan=monthlyCosts(m),agency=data[wk(d)]?.[0],base=data['holiday'+d]?(data[d]??[data['holiday'+d][0],0,0]):bases?bases.get(d):data[d]
 const other=data['meal'+d]?.[0]??data['other'+d]?.[1],work=working(d)
 const active=work||(bases&&!base)||snapshot?.days?.get(d)?.kpi?.output||snapshot?.cur?.daily?.some(x=>x.date===d&&x.amount)
 if(active&&![0,1,2].every(i=>Number.isFinite(base?.[i])))gaps.add('Lương '+short(d))
 const value=x=>{if(!Number.isFinite(x))return 0;recorded=true;return x}
 const schedule=monthDays(m)
 const raw=[0,1,2].map(i=>value(base?.[i]))
 paid(d,raw).forEach((x,i)=>{salary[i]+=x;if(i<2)extras[i]+=x-raw[i];if(x)recorded=true})
 const agencyDays=accounting?viettechDays(d):weekDays(d)
 if(agencyDays.includes(d)){
 if(!Number.isFinite(agency))gaps.add('Viettech '+wk(d))
 salary[3]+=distributed(value(agency),d,agencyDays)
 }
 if(work){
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
 return {cost,salary,extras,gaps:[...gaps],missing:gaps.size,total:recorded?sum(cost):null}
}
// Day and Week use actual work dates, including dates after the monthly cutoffs.
function dailyCosts(d,bases=null){
 const result=costsFor(d,d,bases)
 const month=d.slice(0,7),previous=day(first(d),-1).slice(0,7)
 const plan=monthlyCosts(month)
 function allocation(amount,cutoff){
  const end=month+'-'+cutoff
  const days=dates(previous+'-'+(cutoff+1),end).filter(working)
  if(!working(d)||!days.length)return 0
  return distributed(amount,d>end?days.at(-1):d,days)
 }
 const base=data[d]??bases?.get(d)
 const tv=(base?.[2]??0)+allocation(plan[9],25)
 result.cost[0]+=tv-result.salary[2]
 result.salary[2]=tv
 if(Number.isFinite(plan[6]))result.cost[3]=allocation(plan[6],20)
 else if(d>month+'-20'&&working(d)&&result.gaps.includes('Suất ăn '+short(d))){
  // Older records store meals by date instead of a monthly budget.
  const prior=dates(previous+'-21',month+'-20').filter(working).reverse()
  for(const date of prior){
   const meal=data['meal'+date]?.[0]??data['other'+date]?.[1]
   if(!Number.isFinite(meal))continue
   result.cost[3]=meal
   result.estimatedMeal=date
   result.gaps=result.gaps.filter(g=>g!=='Suất ăn '+short(d))
   result.missing=result.gaps.length
   break
  }
 }
 if(result.total!=null||result.estimatedMeal)result.total=sum(result.cost)
 return result
}
function workDateCosts(a,b,bases=null){
 const parts=dates(a,b).map(d=>dailyCosts(d,bases))
 const result=combineCosts(parts)
 result.mealSources=[...new Set(parts.map(p=>p.estimatedMeal).filter(Boolean))]
 return result
}
function actionDayProfit(d,amount){
 data=readLocal('cost',data)
 const revenue=revenueFor(d,d,amount).total
 const costs=dailyCosts(d)
 if(revenue==null||costs.total==null)return null
 return {profit:revenue-costs.total,partial:Boolean(costs.missing||costs.estimatedMeal)}
}
function selectedCosts(a,b){
 return mode===3||mode===4?workDateCosts(a,b):accountingCosts(a,b)
}
function unitLabor(d,n){
 if(!n||!data[d])return null
 const {cost,gaps}=dailyCosts(d)
 if(gaps.some(x=>/^(Viettech|Lương|Bảo hiểm)/.test(x)))return null
 return (cost[0]+cost[2])/n
}
function laborRows(a,b){
 const list=[]
 for(const d of dates(a,b)){
 const h=data['hours'+d],report=snapshot.days.get(d)
 if(!report?.kpi||!report.kpi.output)continue
 const {n,total,std,mh}=analysisDay(d,report)
 const amount=snapshot.cur?.daily.find(x=>x.date===d)?.amount
 const previousDate=[...snapshot.days.keys()].filter(date=>date<d&&snapshot.days.get(date)?.kpi?.target>0).sort().at(-1)
 const prev=previousDate?snapshot.days.get(previousDate):null
 list.push({d,h,n,total,std,mh,ot:h&&sum(h)?100*h[1]/sum(h):null,growth:sameHourGrowth(report,prev),w:unitLabor(d,n),price:n&&amount!=null&&!snapshot.cur.missing?amount/n:null})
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
 const reports=list.map(r=>dailyCosts(r.date)),costs=reports.map(r=>r.total),full=costs.every(x=>x!=null)
 datesView=list.map(r=>r.date)
 daysView=list.map((r,i)=>(full?[r.amount,r.amount-costs[i],costs[i]]:[r.amount]).map(v=>v/1e6))
 return box('Kết quả kinh doanh theo ngày · Triệu VND'+(full&&(cur?.missing||reports.some(r=>r.missing))?' · Tạm tính':''),'<div class=legend id=dayInfo>'+dayLabel(list.length-1)+'</div>'+curves(datesView.map(d=>short(d).slice(0,5)),seq(full?3:1).map(j=>daysView.map(row=>row[j]))))
}
function liveOverview(){
 if(mode===0&&today===first(today))return periodTabs()+'<p>Tháng này chưa có ngày sản xuất đã kết thúc (D−1).</p>'
 data=readLocal('cost',data)
 ensureOverview()
 const {a,b,u,w}=selected(),{cur,old,period:actual,month:acc,ready}=snapshot
 const current=selectedCosts(a,b),past=selectedCosts(u,w)
 const adj=revenueFor(a,b,cur?.amount),v=adj.total,c=current.total,p=c!=null&&v!=null&&(!cur?.missing||cur.amount>0)?v-c:null
 const amounts=[v,c,p,p!=null&&v>0?p/v*100:null]
 const notes=[!ready?'Đang đọc NextERP…':cur?cur.missing?fmt(cur.missing)+' EA thiếu giá':adj.html?'Sau điều chỉnh':'Theo sản lượng · GMES':'Chưa đọc được GMES',c==null?'Chưa có chi phí đã lưu':current.missing?'Tạm tính · Đã ghi nhận':'Tổng 3 nhóm',p==null?'Chờ đủ dữ liệu':(current.missing||cur?.missing)?'Tạm tính':'Sau chi phí',p!=null&&(current.missing||cur?.missing)?'Tạm tính':'Trên doanh thu']
 let html=periodTabs()+'<p class=sub>'+range(a,b)+'　·　Theo ngày phát sinh　·　VND</p>'
 html+='<div class=cards>'+each(['Doanh thu','Chi phí','Lợi nhuận','Biên lợi nhuận'],(t,i)=>'<article><div class=row><b>'+t+'</b>'+icon([1,5,1,0][i])+'</div><strong>'+(amounts[i]==null?'—':i===3?rate(amounts[i]):money(amounts[i]))+'</strong><small>'+notes[i]+'</small></article>')+'</div>'
 html+=lineTicker(b)
 if(ready&&!cur)html+='<div class=liveNote>Chưa có báo cáo doanh thu. Kiểm tra hàm production và quyền GMES.</div>'
 html+='<div class="grid labor">'+liveAlerts(a,b,u,w,current,past,cur,old)+mhCharts(a,b,laborRows(a,b))+'</div>'
 const metrics=(k,n,from)=>[rate(k?.eff_st),...operations.metrics(snapshot?.reports,from,b).map((v,i)=>!Number.isFinite(v)?'—':i<3?rate(v):fmt(v)),n==null?'—':fmt(n)]
 html+=gauges(a,b,metrics(actual,actual?.output??cur?.qty,a),metrics(acc,acc?.output,first(b)))
 const labels=[...new Set([...(cur?.amounts.keys()||[]),...(old?.amounts.keys()||[])])]
 const legend='<div class=legend><span>'+dot(0)+'Kỳ chọn</span>'+(old?'<span>'+dot(1)+'So với '+range(u,w)+'</span>':'')+'</div>'
 const revenue=cur&&labels.length?bars(labels.map(esc),labels.map(m=>cur.amounts.get(m)||0),labels.map(m=>old?.amounts.get(m)||0)):'Chưa có doanh thu theo model.'
 const cost=c!=null?costChart(current.cost,past.total==null||past.missing||current.missing?[]:past.cost,v):'Chưa nhập đủ các nhóm chi phí.'
 html+='<div class=grid>'+box('Doanh thu theo model',legend+revenue)+box('Cơ cấu chi phí',c==null||past.total==null||past.missing||current.missing?cost:legend+cost)+'</div>'
 return html+liveDaily(cur,adj)
}
function pollOperations(){
 if(!authorized||document.hidden||focusPanel>=0||$('pop').open||!$('screen').hidden)return
 refreshOperations?.()
}
setInterval(pollOperations,30000)
document.addEventListener('visibilitychange',pollOperations)
setInterval(()=>{
 if(!authorized||document.hidden||page!==0||mode===2||isSample()||focusPanel>=0||$('pop').open||document.activeElement.matches('input,select'))return
 resetOverview();draw()
},900000)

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
 if(/^holiday20\d\d-\d\d-\d\d$/.test(k)){
  const d=k.slice(7),amount=data[k][0]
  if(!data[d]&&selected(d.slice(0,7))){
   salary+=amount
   daily.push([short(d)+' · Lễ',dong(amount),'0','0','<b>'+dong(amount)+'</b>','0','0','Lịch làm việc'])
   csv.push([d,'Lương CT ngày lễ',amount,0,0,amount,0,0])
  }
  continue
 }
 const v=data[k]
 if(/^20\d\d-\d\d-\d\d$/.test(k)&&selected(k.slice(0,7))){
 const hours=data['hours'+k]||[],amount=sum(v)
 salary+=amount;seen.add(k)
 daily.push([short(k),...v.map(dong),'<b>'+dong(amount)+'</b>',dong(hours[0]),dong(hours[1]),edit(k)])
 csv.push([k,'Lương ngày',...v,amount,hours[0],hours[1]])
 }
 if(/^20\d\d-W\d\d$/.test(k)){
 const jan=k.slice(0,4)+'-01-04',mon=day(jan,1-(new Date(jan).getUTCDay()||7)+7*(+k.slice(-2)-1))
 const work=viettechDays(mon),n=work.filter(d=>selected(d.slice(0,7))).length
 if(!n)continue
 const amount=sum(work.filter(d=>selected(d.slice(0,7))).map(d=>distributed(v[0],d,work)))
 agency+=amount
 weekly.push([k,range(mon,day(mon,6)),dong(v[0]),v[1]??'—',v[2]??'—',n+'/'+work.length,dong(amount),edit(k)])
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
 '<div class=amounts>'+each(summary,([name,n])=>'<div>'+name+'<b>'+dong(n)+'</b></div>')+'</div><p class=sub>Tổng các khoản đã lưu trên trình duyệt này, chưa phân bổ theo ngày. Không cộng kế hoạch. Viettech tính trọn tuần cho tháng chứa thứ Năm.</p>'+
 (missing.length?'<p style="color:#ad5300">Ngày trong tuần chưa có lương · '+missing.map(d=>short(d).slice(0,5)).join(', ')+'</p>':'')+
 section('Lương và giờ công','Ngày|CT|SV|TV|Tổng lương|Giờ thường|Giờ OT|',daily)+
 section('Viettech','Tuần|Kỳ|Cả tuần|Máy auto|Giờ/máy/ngày|Số ngày|Trong kỳ|',weekly)+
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

window.oqcTarget=day=>monthlyGoals(day.slice(0,7))[1]

window.lossUsdRate=day=>data['fx'+day.slice(0,7)]?.[0]??26200

// Production ST is minutes/EA. Payroll and machine time are hours.
function analysisDay(d,report,revenue){
 const [normal,ot]=data['hours'+d]||[],[,machines,hours]=data[wk(d)]||[]
 const auto=working(d)?(Number.isFinite(machines*hours)?machines*hours:null):0
 const total=Number.isFinite(normal+ot)?normal+ot+(auto||0):null
 const n=report?.kpi?.output,st=report?.kpi?.eff_st,rows=report?.rows||[]
 const notes=[],missing=new Set()
 let minutes=0,units=0
 for(const r of rows){
  if(!r.output)continue
  const v=lookup(r.model,d)
  if(!(v>0))missing.add(r.model)
  else minutes+=v*r.output
  units+=r.output
 }
 const std=units===n&&!missing.size?minutes/60:null
 if(n>0&&!Number.isFinite(st))notes.push('Thiếu hiệu suất ST')
 if(n==null)notes.push('Thiếu sản lượng')
 else if(units!==n)notes.push('Lệch tổng EA theo model')
 if(missing.size)notes.push('Thiếu ST: '+[...missing].join(', '))
 if(!total)notes.push('Thiếu giờ công')
 if(!Number.isFinite(auto))notes.push('Chưa nhập auto')
 const mh=total&&std!=null?100*std/total:null
 const amount=revenue?.amount,priced=revenue?.qty-(revenue?.missing||0)
 if(!Number.isFinite(amount))notes.push('Thiếu doanh thu')
 if(revenue?.missing)notes.push(revenue.missing+' EA thiếu giá')
 return {d,n,reportedQty:revenue?.qty,offDay:!working(d),outputs:rows,salesModels:revenue?.models,normal,ot,auto,total,std,mh,st,unpriced:revenue?.missing||0,avgST:n&&std!=null?minutes/n:null,amount,
  price:priced>0&&Number.isFinite(amount)?amount/priced:null,notes}
}
function analysisGroups(rows,period){
 const groups=new Map()
 for(const r of rows){
  const key=period==='month'?r.d.slice(0,7):period==='week'?wk(r.d):r.d
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(r)
 }
 return Array.from(groups,([key,list])=>{
  const valid=list.filter(r=>Number.isFinite(r.mh)),sales=list.filter(r=>Number.isFinite(r.amount))
  return {key,days:list,mh:valid.length?100*sum(valid.map(r=>r.std))/sum(valid.map(r=>r.total)):null,
   amount:sales.length?sum(sales.map(r=>r.amount))/1e6:null,count:list.length,used:valid.length,sales:sales.length}
 })
}
function analysisProfit(group){
 const {days,count,sales}=group
 if(sales!==count)return {profit:null,note:'Thiếu doanh thu ngày'}
 const a=days[0].d,b=days.at(-1).d
 const base=sum(days.map(r=>r.amount)),missing=days.some(r=>r.unpriced)
 if(missing&&base<=0)return {profit:null,note:'Thiếu giá GMES'}
 const costs=workDateCosts(a,b)
 if(!Number.isFinite(costs.total))return {profit:null,note:'Thiếu chi phí'}
 const adjusted=revenueFor(a,b,base).total
 return {profit:(adjusted-costs.total)/1e6,note:missing||costs.missing||costs.mealSources?.length?'Tạm tính':''}
}
let analysisCharts=[],analysisRun=0
function stopAnalysis(){
 analysisRun++
 analysisCharts.forEach(c=>c.destroy())
 analysisCharts=[]
}
function mountAnalysis(head){
 const until=day(today,-1)
 $('app').innerHTML=head+`<div id="analytics">
 <form class="row"><label>Từ ngày <input type="date" required value="${day(until,-27)}" max="${today}"></label>
 <label>Đến ngày <input type="date" required value="${until}" max="${today}"></label>
 <button class="primary">Cập nhật</button></form>
 <p class="sub" role="status"></p><div id="analysisResult"></div></div>`
 const root=$('analytics'),form=root.querySelector('form'),status=root.querySelector('[role=status]'),result=$('analysisResult')
 async function load(force){
  const [a,b]=Array.from(form.querySelectorAll('input'),x=>x.value)
  stopAnalysis()
  result.replaceChildren()
  if(a>b||index(b)-index(a)>92){status.textContent='Chọn khoảng từ 1 đến 93 ngày.';return}
  const id=analysisRun,current=()=>id===analysisRun&&authorized&&root.isConnected
  const days=dates(a,b),rows=[]
  let cursor=0,done=0
  status.textContent='Đang tải dữ liệu…'
  async function worker(){
   while(current()&&cursor<days.length){
    const d=days[cursor++]
    const report=await api(d,force).catch(()=>null)
    if(!current())return
    const rev=await api(d,force,{report:'revenue',period:'day'}).catch(()=>null)
    if(!current())return
    if(working(d)||report?.kpi?.output||rev?.revenue?.qty||rev?.revenue?.amount||data['hours'+d])rows.push(analysisDay(d,report,rev?.revenue))
    status.textContent='Đang tải '+(++done)+'/'+days.length+' ngày'
   }
  }
  await Promise.all(Array.from({length:4},worker))
  if(!current())return
  rows.sort((a,b)=>a.d.localeCompare(b.d))
  if(!rows.length){status.textContent='Không có ngày sản xuất trong kỳ.';return}
  const issues=rows.filter(r=>r.notes.length).length
  status.textContent=short(a)+' – '+short(b)+' · '+rows.length+' ngày'+(issues?' · Tạm tính · '+issues+' ngày có dữ liệu thiếu':'')
  if(issues){
   const detail=document.createElement('details'),label=document.createElement('summary')
   label.textContent=status.textContent
   detail.append(label,[...new Set(rows.flatMap(r=>r.notes))].join(' · '))
   status.replaceChildren(detail)
  }
  try{await board.loadLibrary()}catch{if(current())status.textContent+=' · Không tải được biểu đồ'}
  if(current())renderAnalysis(result,rows,force,current)
 }
 form.onsubmit=e=>{e.preventDefault();load(true)}
 load(false)
}
function renderAnalysis(root,rows,force,current){
 const two=x=>Number.isFinite(x)?x.toLocaleString('vi-VN',{minimumFractionDigits:2,maximumFractionDigits:2}):'—'
 const num=x=>Number.isFinite(x)?dec(x):'—'
 const goal=targetST()
 const panel=(name,info,control='')=>box(name,control+'<div class="analysisPlot"><canvas role="img" aria-label="'+name+'"></canvas></div><p class="sub">'+info+'</p>')
 root.innerHTML='<div class="analysisGrid">'+
  panel('Hiệu suất MH (%)','Giờ chuẩn = Σ (ST × EA) / 60. Tổng giờ = giờ thường + auto + OT. Chỉ tổng hợp ngày đủ ST và giờ công. Khi chưa khai báo auto, tạm tính theo giờ nhân công.',
   '<select aria-label="Kỳ hiệu suất MH"><option value="day">Ngày</option><option value="week">Tuần</option><option value="month">Tháng</option></select>')+
  panel('Giá bán trung bình ngày (VND/EA)','Doanh thu sản xuất chia số EA có giá trong ngày.')+
  panel('Doanh thu và lợi nhuận tuần (triệu VND)','Cột thể hiện doanh thu sản xuất GMES. Đường thể hiện lợi nhuận sau chuyển kỳ, trừ phế và chi phí theo ngày làm việc. Chỉ tính các ngày trong khoảng chọn.')+
  panel('Sản lượng và giờ OT',`<strong>Ý nghĩa và cách đọc</strong><br>
   Mỗi bong bóng là một ngày. Chạm vào điểm để xem chi tiết. Càng sang phải, giờ OT càng nhiều. Càng lên cao, sản lượng càng lớn. Bong bóng càng lớn, hiệu suất MH càng cao.<br>
   <b style="color:#008561">● ST đạt từ ${two(goal)}%</b> · <b style="color:#b8520e">● ST dưới mục tiêu</b>`+
   `<span class="otGuide">
    <span><b>↖ Trên trái</b>Nhiều EA, ít OT</span>
    <span><b>↗ Trên phải</b>Nhiều EA, nhiều OT</span>
    <span><b>↙ Dưới trái</b>Ít EA, ít OT</span>
    <span><b>↘ Dưới phải</b>Ít EA, nhiều OT</span>
   </span>Ví dụ, nếu hai ngày cùng đạt 35.000 EA, ngày ở bên trái dùng ít giờ OT hơn. Khi thấy điểm ở dưới phải, hãy kiểm tra cơ cấu model, nhân lực và thời gian dừng chuyền trước khi đánh giá hiệu quả tăng ca.`)+
  '</div>'
 decorate()
 if(!window.Chart)return
 const canvases=root.querySelectorAll('canvas')
 function plot(i,type,values,labels,unit,color,tooltip){
  const bubble=type==='bubble'
  const chart=new Chart(canvases[i],{type,data:{labels,datasets:[{label:unit,data:values,borderColor:color,
   backgroundColor:color,borderWidth:bubble?1:2,pointRadius:3,pointHitRadius:9,maxBarThickness:52}]},
   options:{responsive:true,maintainAspectRatio:false,animation:false,locale:'vi-VN',
    interaction:{mode:'nearest',intersect:false,axis:bubble?'xy':'x'},
    scales:{x:{ticks:{maxTicksLimit:8},grid:{display:false},title:{display:bubble,text:'OT (giờ)'}},
     y:{beginAtZero:type==='bar',title:{display:bubble,text:'Sản lượng (EA)'}}},
    plugins:{legend:{display:false},tooltip:{callbacks:{label:tooltip}}}}})
  analysisCharts.push(chart)
  return chart
 }
 const picker=root.querySelector('select')
 let groups=[]
 const mh=plot(0,'line',[],[],'%','#164eaa',ctx=>{
  const g=groups[ctx.dataIndex]
  return two(g.mh)+'% · '+g.used+'/'+g.count+' ngày'
 })
 picker.onchange=()=>{
  groups=analysisGroups(rows,picker.value)
  mh.data.labels=groups.map(g=>picker.value==='day'?short(g.key).slice(0,5):g.key)
  mh.data.datasets[0].data=groups.map(g=>g.mh)
  mh.update()
 }
 picker.onchange()
 plot(1,'line',rows.map(r=>r.price),rows.map(r=>short(r.d).slice(0,5)),'VND/EA','#008561',ctx=>fmt(ctx.raw)+' VND/EA')
 const weeks=analysisGroups(rows,'week')
 const results=weeks.map(analysisProfit)
 const weekly=plot(2,'bar',weeks.map(g=>g.amount),weeks.map(g=>g.key),'Doanh thu','#164eaa',
  ctx=>ctx.dataset.label+' '+two(ctx.raw)+' triệu')
 weekly.data.datasets[0].order=1
 weekly.data.datasets.push({type:'line',label:'Lợi nhuận',data:results.map(r=>r.profit),
  borderColor:'#c55310',backgroundColor:'#c55310',borderWidth:3,pointRadius:4,order:0})
 weekly.options.interaction.mode='index'
 weekly.options.plugins.legend.display=true
 weekly.options.plugins.tooltip.callbacks.afterBody=items=>results[items[0].dataIndex].note
 weekly.update()
 const warnings=results.flatMap((r,i)=>r.note?[weeks[i].key+' · '+r.note]:[])
 if(warnings.length)canvases[2].closest('article').querySelector('.sub').textContent+=' '+warnings.join(' / ')
 const points=rows.filter(r=>[r.ot,r.n,r.mh,r.st].every(Number.isFinite)).map(r=>({x:r.ot,y:r.n,r:Math.max(3,Math.sqrt(r.mh)*1.5),row:r}))
 plot(3,'bubble',points,[],'EA',points.map(p=>p.row.st>=goal?'#008561aa':'#df7928bb'),ctx=>{
  const r=ctx.raw.row
  return [short(r.d),fmt(r.n)+' EA · OT '+num(r.ot)+' giờ','MH '+two(r.mh)+'% · ST '+two(r.st)+'%']
 })
 canvases.forEach((c,i)=>{
  if(!analysisCharts[i].data.datasets[0].data.some(x=>x!=null))c.parentElement.insertAdjacentHTML('beforeend','<span>Chưa đủ dữ liệu</span>')
 })
 const tabs=document.createElement('div')
 tabs.className='analysisTabs'
 const sections=[root.firstElementChild,document.createElement('div'),document.createElement('div')]
 root.prepend(tabs)
 const loaded=new Set([0])
 const metrics=rows.map(productivity)
 const datesShown=rows.map(r=>short(r.d).slice(0,5))
 const palette=['#164eaa','#008561','#c55310','#8055ac','#357e96','#aa4162','#817522','#738395']
 const values=key=>rows.map(r=>r[key]??null)
 const metric=key=>metrics.map(r=>r[key])
 const provisional=metrics.some(r=>r.provisional)?' Tạm tính theo dữ liệu đã ghi nhận.':''
 function addChart(section,name,info,labels,series,style='line'){
  section.insertAdjacentHTML('beforeend',panel(name,info))
  const canvas=section.lastElementChild.querySelector('canvas')
  if(!series.some(s=>s[1].some(Number.isFinite))){
   canvas.parentElement.innerHTML='<span>Chưa đủ dữ liệu</span>'
   return
  }
  const stacked=style==='stack',mix=style==='mix',dual=style==='dual'
  const datasets=series.map(([label,data,type='line',color],i)=>({
   label,data,type,order:type==='bar'?2:1,yAxisID:dual&&i?'money':'y',
   borderColor:color??palette[i],backgroundColor:mix?palette:color??palette[i],borderWidth:2,
   pointRadius:3,maxBarThickness:44
  }))
  const scales={x:{stacked,grid:{display:false},ticks:{maxTicksLimit:8}},
   y:{stacked,beginAtZero:datasets.some(d=>d.type==='bar'),title:{display:dual,text:'EA'}}}
  if(dual)scales.money={position:'right',title:{display:true,text:'VND/EA'},grid:{drawOnChartArea:false}}
  if(mix)for(const ds of datasets){delete ds.yAxisID;ds.borderColor='#fff'}
  const chart=new Chart(canvas,{type:datasets[0].type,data:{labels,datasets},options:{
   responsive:true,maintainAspectRatio:false,animation:false,locale:'vi-VN',
   interaction:{mode:mix?'nearest':'index',intersect:false},
   scales:mix?{}:scales,plugins:{legend:{display:mix||series.length>1,position:'bottom',labels:{boxWidth:12}},
    tooltip:{callbacks:{label:ctx=>{
     const suffix=mix?' · '+two(ctx.raw*100/sum(ctx.dataset.data))+'%':''
     return ctx.dataset.label+' '+two(ctx.raw)+suffix
    }}}}
  }})
  analysisCharts.push(chart)
 }
 async function extra(i){
  const section=sections[i]
  const chart=(...args)=>addChart(section,...args)
  if(i===1){
   chart('Giá trị mỗi MH (VND)','Doanh thu điều chỉnh, tổng chi phí và lợi nhuận chia tổng giờ gồm auto. Đường lợi nhuận dưới 0 là lỗ.'+provisional,datesShown,
    [['Doanh thu/MH',metric('revenueMH'),'bar'],['Chi phí/MH',metric('costMH'),'bar'],['Lợi nhuận/MH',metric('profitMH')]])
   chart('Chi phí nhân công (VND/EA)','Lương, Viettech và bảo hiểm chia sản lượng thực tế. Ngày thiếu chi phí nhân công để trống.',datesShown,[['VND/EA',metric('labor')]])
   chart('Tỷ lệ OT (%)','Giờ OT chia tổng giờ thường và OT của nhân viên. Tỷ lệ cao cho thấy mức phụ thuộc vào tăng ca lớn.',datesShown,[['OT (%)',metric('otRate')]])
  }else{
   chart('Hiệu suất MH và ST (%)','So sánh hiệu suất tổng giờ gồm auto với hiệu suất ST từ GMES theo ngày.'+provisional,datesShown,[['MH (%)',values('mh')],['ST (%)',values('st')]])
   chart('Sản lượng, giá bán và lợi nhuận/EA','Cột theo trục trái. Hai đường theo trục phải. Giá bán tính trên EA có giá, lợi nhuận tính trên toàn bộ EA thực tế.'+provisional,datesShown,
    [['Sản lượng',values('n'),'bar'],['Giá bán',values('price')],['Lợi nhuận/EA',metric('profitEA')]],'dual')
   for(const [key,title,unit] of [['outputs','sản lượng','EA'],['salesModels','doanh thu','triệu VND']]){
    const mix=modelMix(rows,key)
    const missing=rows.filter(r=>!r[key]?.length&&(key==='outputs'?r.n:r.amount)!==0).length
    chart('Cơ cấu '+title+' theo model','Tỷ trọng theo '+unit+' trong kỳ. Chạm vào từng phần để xem giá trị và tỷ lệ.'+(missing?' Thiếu dữ liệu model '+missing+' ngày.':'')+(key==='salesModels'?' Chỉ gồm doanh thu sản xuất đã ghi nhận.':''),mix.map(x=>x[0]),[[unit,mix.map(x=>x[1]),'doughnut']],'mix')
   }
  }
  decorate()
  const message=document.createElement('p')
  section.append(message)
  message.className='sub'
  message.textContent=i===1?'Đang tải chấm công…':'Đang tải kế hoạch Line Confirm…'
  let cursor=0
  async function worker(){
   while(current()&&cursor<rows.length){
    const r=rows[cursor++]
    const response=await api(r.d,force,{report:i===1?'manpower':'line-confirm'}).catch(()=>null)
    if(!current())return
    if(i===1){
     const hr=response?.manpower
     r.staff=hr?.date===r.d?staffAtWork(hr,board.staffGroup):null
     r.hrWarning=hr?.warning
    }else r.plan=response?.lineConfirm??null
   }
  }
  if(i===2||operations.supports(availableReports,'manpower'))await Promise.all(Array.from({length:3},worker))
  if(!current())return
  message.remove()
  if(i===1){
   const missing=rows.filter(r=>!r.staff).length
   const warnings=rows.filter(r=>r.hrWarning).length
   const note=(!operations.supports(availableReports,'manpower')?' Báo cáo nhân lực chưa khả dụng.':'')+(missing?' Thiếu chấm công '+missing+' ngày.':'')+(warnings?' Có cảnh báo chấm công '+warnings+' ngày.':'')
   chart('Sản lượng trên người đi làm (EA/người)','EA thực tế chia số người đi làm trong các ca đã ghi nhận.'+note,datesShown,[['EA/người',rows.map(r=>r.staff&&sum(r.staff)>0&&Number.isFinite(r.n)?r.n/sum(r.staff):null)]])
   chart('Cơ cấu nhân lực đi làm (người)','Mỗi cột là số người đi làm trong các ca đã ghi nhận, không gồm người nghỉ.'+note,datesShown,
    board.staffLabels.map((name,j)=>[name,rows.map(r=>r.staff?.[j]??null),'bar',board.staffColors[j]]),'stack')
  }else{
   const pairs=weeks.map(w=>weeklyPlan(w.days))
   const missing=rows.filter(r=>weeklyActual(r)==null)
   const recovered=rows.filter(r=>!Number.isFinite(r.n)&&weeklyActual(r)>0)
   const note='Line Confirm và sản lượng thực tế trong các ngày đã chọn.'+
    (missing.length?' * Thực tế chưa đủ, thiếu '+missing.map(r=>short(r.d)).join(', ')+'.':'')+
    (recovered.length?' Bổ sung từ chi tiết model hoặc báo cáo doanh thu GMES cho '+recovered.length+' ngày.':'')+
    (rows.some(r=>!Number.isFinite(r.plan))?' Để trống kế hoạch tuần nếu thiếu Line Confirm.':'')
   chart('Kế hoạch và thực tế tuần (EA)',note,weeks.map(w=>w.key+(w.days.some(r=>weeklyActual(r)==null)?' *':'')),
    ['Kế hoạch','Thực tế'].map((name,j)=>[name,pairs.map(p=>p[j]),'bar']))
  }
  decorate()
 }
 ;['Tổng hợp','Hiệu quả nhân lực','Hiệu quả sản xuất'].forEach((label,i)=>{
  const button=document.createElement('button')
  button.textContent=label
  button.setAttribute("aria-label",label)
  tabs.append(button)
  if(i){sections[i].className='analysisGrid';root.append(sections[i])}
  button.onclick=()=>{
   root.dataset.activeGroup=i
   sections.forEach((section,j)=>{
    section.hidden=i!==j
    tabs.children[j].classList.toggle('primary',i===j)
    tabs.children[j].setAttribute('aria-pressed',String(i===j))
   })
   if(!loaded.has(i)){loaded.add(i);extra(i)}
   analysisCharts.forEach(c=>{if(sections[i].contains(c.canvas))c.resize()})
  }
 })
 tabs.children[Number(root.dataset.activeGroup)||0].click()
}

function staffAtWork(report,group){
 const source=report?.allRows??report?.rows
 if(!source?.length)return null
 const counts=[0,0,0,0]
 for(const r of source){
  if(!Number.isSafeInteger(r.working)||r.working<0)return null
  const i=group(r.type)
  counts[i]+=r.working
 }
 return counts
}
function modelMix(rows,key){
 const totals=new Map()
 for(const dayRow of rows){
  for(const item of dayRow[key]||[]){
   if(!Number.isFinite(item.output)||item.output<=0)continue
   const model=forecastModel(item.model)||'Chưa rõ'
   totals.set(model,(totals.get(model)||0)+item.output)
  }
 }
 const sorted=[...totals].sort((a,b)=>b[1]-a[1])
 return sorted.length<=8?sorted:[...sorted.slice(0,7),['Khác',sum(sorted.slice(7).map(x=>x[1]))]]
}
function productivity(r){
 const cost=dailyCosts(r.d),amount=revenueFor(r.d,r.d,r.amount).total
 const profit=Number.isFinite(amount)&&Number.isFinite(cost.total)&&(!r.unpriced||r.amount>0)?amount-cost.total:null
 const divide=(n,d)=>Number.isFinite(n)&&d>0?n/d:null
 return {revenueMH:divide(amount,r.total),costMH:divide(cost.total,r.total),profitMH:divide(profit,r.total),
  labor:unitLabor(r.d,r.n),profitEA:divide(profit,r.n),otRate:divide(100*r.ot,r.normal+r.ot),
  provisional:!!(cost.missing||cost.estimatedMeal||r.unpriced||r.auto==null)}
}
function weeklyActual(r){
 if(Number.isFinite(r.n))return r.n
 if(r.outputs?.length&&r.outputs.every(x=>Number.isFinite(x.output))){
  const units=sum(r.outputs.map(x=>x.output))
  if(units>0)return units
 }
 if(Number.isFinite(r.reportedQty)&&r.reportedQty>0)return r.reportedQty
 if(r.offDay&&r.plan===0&&r.reportedQty===0)return 0
 return null
}
function weeklyPlan(days){
 const plan=days.length&&days.every(r=>Number.isFinite(r.plan))?sum(days.map(r=>r.plan)):null
 const actual=days.map(weeklyActual).filter(Number.isFinite)
 return [plan,actual.length?sum(actual):null]
}

let stopAutoPlan=()=>{}
function mountAutoPlan(head){
 const root=$('app')
 root.innerHTML=head+`<div id="tabs" style="flex-wrap:wrap">
 <button class="primary">Tổng quan</button><button style="white-space:normal">Báo cáo sản lượng daily theo khung giờ</button></div>
 <div id="autoPlan"></div><p hidden>Báo cáo theo khung giờ sẽ được bổ sung sau.</p>`
 const panel=$('autoPlan'),tabs=root.querySelectorAll('#tabs button')
 function open(){
  const host=document.createElement('section')
  panel.replaceChildren(host)
  stopAutoPlan=window.mountGmesOverview(host,api)
 }
 tabs.forEach((tab,i)=>tab.onclick=()=>{
  if(tab.classList.contains('primary'))return
  tabs.forEach(b=>b.classList.toggle('primary',b===tab))
  panel.hidden=!!i;panel.nextElementSibling.hidden=!i
  if(i)stopAutoPlan()
  else open()
 })
 open()
}
