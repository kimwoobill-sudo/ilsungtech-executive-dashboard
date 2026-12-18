// Local, account-scoped snapshots. Only aggregate fields are retained.
const operations=(()=>{
 const sources=[
  [['OQC Defect Counter','il-sung-tech-erp/oqc-defect-counter?creation=%5B%22Timespan%22%2C%22last+90+days%22%5D'],['OQC Dashboard','quality/oqc-dashboard']],
  [['Material Request Report','stock/material-request-report'],['Material Request Board','stock/material-request-board']],
  [['Weekly Manpower Entry','il-sung-tech-erp/weekly-manpower-entry'],['Standard Manpower','shift-and-attendance/standard-manpower']]
 ]
 const fields=[
  ['Line','SL kiểm','SL lỗi','Loss (%)'],
  ['Mã vật tư','Đầu tháng','Phát sinh','Đã xử lý','Ngày kế hoạch'],
  ['Bộ phận','Định biên','Active','Working']
 ]
 const hints=[
  'Mỗi line một dòng. SL lỗi là số sản phẩm lỗi trong số đã kiểm. Loss nhập theo %, có thể bỏ trống.',
  'Đơn vị EA. Phát sinh và đã xử lý là số lũy kế từ đầu tháng. Ngày kế hoạch có thể bỏ trống.',
  'Nhập số người theo bộ phận tại ngày chốt. Active là số đang làm việc theo danh sách, Working là số có mặt.'
 ]
 const keys=['qa','lossDate','hrDate']
 const current=i=>[qa,lossDate,hrDate][i]
 const prefix=(i,d)=>'ops'+i+':'+d+':'
 const link=i=>each(sources[i],([title,path])=>'<a href="https://next.il-sungtech.com/desk/'+path+'" target="_blank" rel="noopener noreferrer">'+title+' ↗</a>')
 const display=n=>n==null?'—':fmt(n)
 const pct=(n,d)=>d>0?100*n/d:null
 const sumAt=(list,j)=>sum(list.map(row=>row[j]))
 function read(i,d,db=data){
  const p=prefix(i,d)
  return Object.keys(db).filter(k=>k.startsWith(p)).map(k=>[k.slice(p.length),...db[k]])
 }
 function parse(i,input){
  const seen=new Set(),rows=[]
  for(const [j,cells] of input.entries()){
   const fail=msg=>{throw Error('Dòng '+(j+1)+' · '+msg)}
   if(cells.every(x=>!String(x??'').trim()))continue
   if(cells.slice(fields[i].length).some(x=>String(x??"").trim()))fail("Thừa cột")
   const name=String(cells[0]??'').trim().replace(/\s+/g,' ')
   if(!name||name.length>100||seen.has(name.toLowerCase()))fail('Thiếu hoặc trùng '+fields[i][0])
   seen.add(name.toLowerCase())
   const values=fields[i].slice(1).map((label,k)=>{
    const raw=String(cells[k+1]??'').trim()
    if(i===1&&k===3){
     if(!raw)return 0
     let iso=raw.replace(/^(\d\d)\/(\d\d)\/(\d{4})$/,'$3-$2-$1')
     if(/^\d{5}$/.test(raw))iso=day('1899-12-30',+raw)
     if(!/^20\d\d-\d\d-\d\d$/.test(iso)||!Number.isFinite(Date.parse(iso))||day(iso,0)!==iso)fail('Ngày kế hoạch dùng dd/mm/yyyy')
     return index(iso)
    }
    if(i===0&&k===2){
     if(!raw)return -1
     const v=Number(raw.replace(',','.').replace(/%$/,''))
     if(!Number.isFinite(v)||v<0||v>100)fail(label)
     return v
    }
    if(!/^\d+$/.test(raw)||!Number.isSafeInteger(+raw))fail(label+' cần số nguyên không âm')
    return +raw
   })
   const [a,b,c]=values
   if(i===0&&b>a)fail('SL lỗi vượt SL kiểm')
   if(i===1&&c>a+b)fail('Đã xử lý vượt tổng tồn và phát sinh')
   if(i===2&&c>b)fail('Working vượt Active')
   rows.push([name,...values])
  }
  if(!rows.length)throw Error('Chưa có dòng dữ liệu.')
  return rows
 }
 function ratios(d){
  const entries=qualityEntries(d)
  const results=entries.map(([line,x,y])=>[line,x,y,null,null])
  for(const [line,n,bad,loss] of read(0,d)){
   const j=results.findIndex(r=>r[0].toLowerCase()===line.toLowerCase())
   const row=[line,pct(bad,n)??-1,loss<0&&j>=0?results[j][2]:loss,n,bad]
   if(j<0)results.push(row);else results[j]=row
  }
  return results
 }
 function qualityRate(rows){
  const counted=rows.filter(r=>r[3]!=null)
  if(rows.some(r=>r[3]==null&&r[1]>=0))return null
  return pct(sumAt(counted,4),sumAt(counted,3))
 }
 const normalize=v=>String(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase()
 function selectQuality(rows,goals,query='',alertsOnly=false){

  const term=normalize(query.trim())
  return rows.filter(r=>(!term||normalize(r[0]).includes(term))&&(!alertsOnly||r[1]>goals[1]||r[2]>goals[2]))
 }
 function qualityTable(rows,goals){
  if(!rows.length)return '<div class=qualityEmpty><b>Không có line phù hợp</b><p>Thử tên line khác hoặc tắt lọc vượt ngưỡng.</p></div>'
  return table('Line|SL kiểm|SL lỗi|OQC (%)|Loss (%)|Trạng thái',rows.map(([line,o,l,n,b])=>{
   const alert=o>goals[1]||l>goals[2],missing=!(n>0)
   const label=alert?'Vượt ngưỡng':o<0&&l<0?'Chưa đủ chỉ số':'Trong ngưỡng đã có'
   return [esc(line),display(n),display(b),o<0?'—':rate(o),l<0?'—':rate(l),'<span class="qualityBadge '+(alert?'isAlert':missing?'isMissing':'isOk')+'">'+label+'</span>'+(missing?'<small class=qualityMissing>Thiếu cơ sở SL kiểm</small>':'')]
  }))
 }
 function filterQuality(){
  const search=$('qualitySearch'),alerts=$('qualityAlerts'),output=$('qualityRows'),count=$('qualityCount')
  if(!search||!alerts||!output||!count)return
  const rows=ratios(current(0)),goals=monthlyGoals(current(0).slice(0,7)),filtered=selectQuality(rows,goals,search.value,alerts.checked)
  output.innerHTML=qualityTable(filtered,goals)
  count.textContent=filtered.length+' / '+rows.length+' line'+(filtered.length?' · OQC nhóm '+rate(qualityRate(filtered)):'')
 }
 function lossInfo(rows){
  if(!rows.length)return null
  const opening=sumAt(rows,1),added=sumAt(rows,2),closed=sumAt(rows,3)
  return {opening,added,closed,end:opening+added-closed}
 }
 function staffInfo(rows){
  if(!rows.length)return null
  const target=sumAt(rows,1),active=sumAt(rows,2),working=sumAt(rows,3)
  return {target,active,working,attendance:pct(working,active)}
 }
 function overview(a,b){
  const ds=dates(a,b),q=ds.flatMap(ratios),hr=ds.flatMap(d=>read(2,d)),last=staffInfo(read(2,b))
  const loss=q.filter(r=>r[2]>=0)
  return [rate(qualityRate(q)),loss.length===1?rate(loss[0][2]):'—',rate(staffInfo(hr)?.attendance),display(last?.working),display(lossInfo(read(1,b))?.end)]
 }
 function cards(items){
  return '<div class=cards>'+each(items,([label,value,note])=>'<article><b>'+label+'</b><strong>'+value+'</strong><small>'+note+'</small></article>')+'</div>'
 }
 function plot(title,items,limit=null){
  const rows=items.filter(x=>x[1]!=null&&x[1]>=0).sort((a,b)=>b[1]-a[1])
  const max=Math.max(1,...rows.map(x=>x[1]),limit||0)
  return box(title,rows.length?'<div class=opBars>'+each(rows,([name,n,flag])=>'<div><div class=row><b>'+esc(name)+'</b><b>'+ (limit==null?fmt(n):rate(n))+'</b></div><div class=split><div style="height:100%;background:'+((flag??(limit!=null&&n>limit))?'#cf5141':'#164fa6')+';width:'+100*n/max+'%"></div></div></div>')+'</div>':'Chưa có dữ liệu')
 }
 function history(i,d){
  const series=dates(first(d),d).map(x=>{
   const rows=read(i,x)
   return [x,i===0?qualityRate(ratios(x)):i===1?lossInfo(rows)?.end:staffInfo(rows)?.attendance]
  }).filter(r=>r[1]!=null)
  if(!series.length)return ''
  return box(['OQC theo ngày · %','Tồn cuối ngày · EA','Tỷ lệ đi làm · %'][i],curves(series.map(r=>short(r[0]).slice(0,5)),[series.map(r=>r[1])]))
 }
 function issue(i,row,cutoff){
  if(i===1){
   const [,opening,added,closed,plan]=row
   return opening+added===closed?'Đã xử lý':!plan?'Chưa có kế hoạch':plan<cutoff?'Quá hạn':plan===cutoff?'Đến hạn':'Còn hạn'
  }
  return row[3]<row[1]?'Thiếu người':row[3]===row[1]?'Đủ người':'Dư người'
 }
 function breakdown(i,query='',status=''){
  const cutoff=index(current(i)),term=normalize(query.trim())
  const rows=read(i,current(i)).filter(r=>normalize(r[0]).includes(term)&&(!status||issue(i,r,cutoff)===status))
  if(!rows.length)return '<p class=qualityEmpty>Không có kết quả phù hợp.</p>'
  const loss=i===1
  const value=r=>loss?r[1]+r[2]-r[3]:r[1]-r[3]
  rows.sort((a,b)=>value(b)-value(a))
  const staff=loss?null:staffInfo(rows)
  const summary=loss?'Tồn '+fmt(lossInfo(rows).end)+' EA':'Có mặt '+fmt(staff.working)+' / '+fmt(staff.active)+' · Đi làm '+rate(staff.attendance)
  const headings=loss?'Mã|Đầu kỳ|Tăng|Giảm|Tồn|Kế hoạch|Trạng thái':'Bộ phận|Định biên|Active|Có mặt|Vắng|Đi làm|Thiếu|Trạng thái'
  return '<p class=sub role=status>'+rows.length+' dòng · '+summary+'</p>'+table(headings,rows.map(r=>{
   const [name,a,b,c,p]=r
   const cells=loss?[fmt(a),fmt(b),fmt(c),fmt(value(r)),p?short(day('1970-01-01',p)):'—']:[fmt(a),fmt(b),fmt(c),fmt(b-c),rate(pct(c,b)),fmt(Math.max(0,value(r)))]
   const label=issue(i,r,cutoff),warn=['Quá hạn','Chưa có kế hoạch','Thiếu người'].includes(label)
   return [esc(name),...cells,'<span class="qualityBadge '+(warn?'isAlert':'')+'">'+label+'</span>']
  }))
 }
 function filterDetails(i){
  $('opsRows').innerHTML=breakdown(i,$('opsQuery').value,$('opsStatus').value)
 }
 function details(i){
  const options=i===1?['Chưa có kế hoạch','Quá hạn','Đến hạn','Còn hạn','Đã xử lý']:['Thiếu người','Đủ người','Dư người']
  return '<div class=qualityFilters><label>Tìm '+(i===1?'mã vật tư':'bộ phận')+'<input id=opsQuery type=search oninput="operations.filterDetails('+i+')"></label><label>Trạng thái<select id=opsStatus onchange="operations.filterDetails('+i+')"><option value="">Tất cả</option>'+each(options,x=>'<option>'+x+'</option>')+'</select></label></div><div id=opsRows>'+breakdown(i)+'</div>'
 }
 function view(i){
  const d=current(i),goals=monthlyGoals(d.slice(0,7)),rows=read(i,d)
  const toolbar='<div class=opTools>'+issueDate(keys[i],d)+link(i)+(admin?'<button onclick="operations.edit('+i+')">Nhập dữ liệu</button>':'')+'</div>'
  const grid=(l,r)=>'<div class="grid opGrid">'+l+r+'</div>'
  const trend=history(i,d)
  const q=i===0?ratios(d):[]
  if(!(i===0?q:rows).length){
   const saved=Object.keys(data).map(k=>k.split(':')).filter(([type,date])=>
    (type==='ops'+i||i===0&&type==='quality')&&/^20\d{2}-\d{2}-\d{2}$/.test(date)&&date<d
   ).map(parts=>parts[1]).sort().pop()
   const jump=saved?'<button onclick="'+keys[i]+'=&quot;'+saved+'&quot;;draw()">Xem ngày gần nhất · '+short(saved)+'</button>':''
   const enter=admin?'<button class=primary onclick="operations.edit('+i+')">'+['Nhập OQC','Nhập tồn','Nhập nhân lực'][i]+'</button>':''
   const headings=['Chưa ghi nhận chỉ số chất lượng','Chưa ghi nhận tồn vật tư','Chưa ghi nhận nhân lực']
   const plan=[
    [['OQC ngày','—','Mục tiêu ≤ '+rate(goals[1])],['Material Loss','—','Mục tiêu ≤ '+rate(goals[2])],['SL kiểm','—','Sản phẩm'],['SL lỗi','—','Sản phẩm']],
    [['Tồn cuối kỳ','—','Mục tiêu ≤ '+fmt(goals[5])+' EA']],
    [['Có mặt','—','Người'],['Tỷ lệ đi làm','—','Mục tiêu ≥ '+rate(goals[3])],['Vắng','—','Người'],['Thiếu định biên','—','Người']]
   ]
   const help='Chưa có bản ghi trên trình duyệt này. '+(admin?'Nhập dữ liệu hoặc chọn ngày đã lưu.':'Chọn ngày đã lưu hoặc liên hệ quản trị viên.')
   const live=!hasReport(i)||d<'2020-01-01'?'':'<button onclick="operationsDay='+keys[i]+';operationsLive=true;draw()">Thử NextERP · '+short(d)+'</button>'
   return '<section class=qualityBoard>'+toolbar+cards(plan[i])+box(headings[i],'<div class=qualityEmpty><b>'+short(d)+'</b><p>'+help+'</p><div class=row>'+jump+live+enter+'</div></div>')+trend+'</section>'
  }
  if(i===0){
   const intro='<div class=qualityIntro><div><b>Chất lượng theo line</b><p>OQC dựa trên số lỗi / số kiểm. Material Loss hiển thị theo tỷ lệ đã nhập.</p></div><span>Dữ liệu trên trình duyệt · '+short(d)+'</span></div>'
   const monthRows=dates(first(d),d).flatMap(ratios)
   const n=sumAt(rows,1),bad=sumAt(rows,2)
   const missing=q.filter(r=>!(r[3]>0)).length
   const notice='<p class="qualityNotice '+(missing?'hasMissing':'')+'">'+(missing?missing+' / '+q.length+' line chưa có cơ sở SL kiểm. OQC tổng không lấy trung bình các tỷ lệ; dấu — khi chưa đủ cơ sở tính.':q.length+' / '+q.length+' line có cơ sở SL kiểm. OQC tổng được tính theo số lỗi / số kiểm, không lấy trung bình tỷ lệ.')+'</p>'
   const filters='<div class=qualityFilters><label>Tìm line<input id=qualitySearch type=search placeholder="Nhập tên line…" oninput="operations.filterQuality()"></label><label class=qualityCheck><input id=qualityAlerts type=checkbox onchange="operations.filterQuality()"> Chỉ line vượt ngưỡng</label><p id=qualityCount role=status>'+q.length+' / '+q.length+' line</p></div>'
   return '<section class=qualityBoard>'+toolbar+intro+cards([['OQC ngày',rate(qualityRate(q)),'≤ '+rate(goals[1])],['OQC lũy kế',rate(qualityRate(monthRows)),'Theo SL kiểm đã nhập'],['Lỗi / Kiểm',rows.length?fmt(bad)+' / '+fmt(n):'—','EA · Có số lượng'],['Line vượt ngưỡng',fmt(selectQuality(q,goals,'',true).length),'OQC hoặc Loss']])+notice+
   grid(plot('OQC · ≤ '+rate(goals[1]),q.map(r=>r.slice(0,2)),goals[1]),plot('Material Loss · ≤ '+rate(goals[2]),q.map(r=>[r[0],r[2]]),goals[2]))+
   box('Chi tiết theo line',filters+'<div id=qualityRows>'+qualityTable(q,goals)+'</div><p class=sub>Bộ lọc chỉ áp dụng bảng chi tiết, không thay đổi tổng và biểu đồ. Ngưỡng OQC ≤ '+rate(goals[1])+' · Loss ≤ '+rate(goals[2])+'.</p>')+trend+'</section>'
  }
  if(i===1){
   const {opening,added,closed,end}=lossInfo(rows)
   const items=rows.map(([name,a,b,c,p])=>[name,a+b-c,p,a,b,c]).sort((a,b)=>b[1]-a[1])
   const unplanned=items.filter(r=>r[1]>0&&!r[2])
   const days=monthDays(d.slice(0,7)),elapsed=days.filter(x=>x<=d).length
   const forecast=elapsed?Math.max(0,Math.round(opening+(added-closed)*days.length/elapsed)):null
   return toolbar+cards([['Pending Loss',fmt(end),'≤ '+fmt(goals[5])+' EA'],['Phát sinh',fmt(added),'Đầu kỳ '+fmt(opening)],['Đã xử lý',fmt(closed),'EA · Lũy kế'],['Forecast cuối tháng',display(forecast),elapsed+' / '+days.length+' ngày làm việc']])+
   grid(plot('Top 10 tồn · EA',items.slice(0,10).map(r=>r.slice(0,2))),plot('Chưa có kế hoạch · EA',unplanned.slice(0,10).map(r=>[r[0],r[1],true])))+
   box('Đối chiếu vật tư',details(1))+trend
  }
  const h=staffInfo(rows),hours=data['hours'+d]
  const shortTeams=rows.filter(([,t,,w])=>w<t)
  const deficit=shortTeams.reduce((n,[,t,,w])=>n+t-w,0)
  const summary=box('Phân bổ theo bộ phận','<p class="qualityNotice '+(deficit?'hasMissing':'')+'">'+shortTeams.length+' / '+rows.length+' bộ phận thiếu tổng cộng '+fmt(deficit)+' người trước khi bù trừ giữa các bộ phận.</p>')
  return toolbar+cards([['Có mặt',fmt(h.working),'Định biên '+fmt(h.target)],['Đi làm',rate(h.attendance),'Mục tiêu '+rate(goals[3])],['Vắng',fmt(h.active-h.working),'Active '+fmt(h.active)],['Thiếu định biên',fmt(Math.max(0,h.target-h.working)),'Kế hoạch tháng '+fmt(goals[4])]])+
  summary+grid(plot('Có mặt · Người',rows.map(r=>[r[0],r[3]])),plot('Thiếu định biên · Người',rows.filter(r=>r[1]>r[3]).map(r=>[r[0],r[1]-r[3],true])))+
  box('Nhân lực theo bộ phận',details(2)+(hours?'<p class=sub>Giờ thường '+dec(hours[0])+' · OT '+dec(hours[1])+' · '+rate(pct(hours[1],sum(hours)))+'</p>':''))+trend
 }
 function edit(i){if(admin){adminTab=4+i;go(6)}}
 const printable=(i,rows)=>rows.map(row=>row.map((v,k)=>i===1&&k===4?v?short(day('1970-01-01',v)):'':v===-1?'':String(v)))
 function editor(i){
  if(!admin)return ''
  const d=current(i),text=printable(i,read(i,d)).map(row=>row.join('\t')).join('\n')
  return box(names[i+3]+' · '+short(d),'<div class=opTools>'+issueDate(keys[i],d)+link(i)+'</div><p>'+hints[i]+'</p><p class=sub>Nhập theo thứ tự bên dưới, cách bằng phím Tab khi sao chép từ Excel hoặc dấu ; khi gõ tay. Bỏ dòng tiêu đề. Tệp XLSX dùng trang đầu tiên.</p><b>'+fields[i].join(' · ')+'</b><div class=opImport oninput="document.getElementById(\'opPreview\').replaceChildren()"><textarea id=opText rows=7 aria-label="Dữ liệu theo ngày">'+esc(text)+'</textarea><input type=file accept=".xlsx" onchange="operations.loadFile(this)"><button onclick="operations.preview('+i+')">Đối chiếu</button><div id=opPreview role=status></div></div>')
 }
 async function loadFile(input){
  const area=$('opText')
  if(!input.files.length)return
  area.disabled=true
  try{
   const rows=(await book(input)).sheet(0).usedRange().value()
   area.value=rows.map(r=>r.join('\t')).join('\n')
  }catch{if(area.isConnected)$('opPreview').textContent='Không đọc được tệp. Có thể dán dữ liệu từ Excel.'}
  finally{area.disabled=false;input.value=''}
 }
 function preview(i){
  if(!admin||!authorized||adminTab!==4+i||$('opText').disabled)return
  const d=current(i),out=$('opPreview')
  try{
   const rows=parse(i,$('opText').value.split(/\r?\n/).map(s=>s.split(s.includes('\t')?'\t':';')))
   out.innerHTML=table(fields[i].join('|'),printable(i,rows).map(row=>row.map(s=>esc(s))))+'<button class=primary>Lưu '+rows.length+' dòng · '+short(d)+'</button>'
   out.querySelector('button.primary').onclick=()=>{
    if(!admin||!authorized||!out.isConnected||current(i)!==d||adminTab!==4+i)return
    const next={...readLocal('cost',data)},p=prefix(i,d),old=Object.keys(next).filter(k=>k.startsWith(p))
    if(old.length&&!confirm('Thay toàn bộ '+old.length+' dòng '+names[i+3]+' ngày '+short(d)+'?'))return
    for(const k of old)delete next[k]
    for(const [name,...values] of rows)next[p+name]=values
    saveLocal('cost',next);data=next;resetOverview();go(3+i)
   }
  }catch(e){out.textContent=e.message}
 }
 return {issue,filterDetails,view,editor,edit,preview,loadFile,ratios,overview,parse,lossInfo,staffInfo,qualityRate,selectQuality,filterQuality}
})()
