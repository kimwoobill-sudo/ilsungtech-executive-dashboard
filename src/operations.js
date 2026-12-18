// Operations are read exclusively through the authenticated NextERP reader.
const operations=(()=>{
 const reports=['quality','pending','manpower']
 const supports=(available,report)=>Array.isArray(available)&&available.includes(report)
 async function summary(read,available,date){
  const [quality,pending,manpower]=await Promise.all(reports.map(async report=>{
   if(!supports(available,report))return null
   try{
    const result=await read(date,true,{report})
    if(result.date===date&&result[report]?.date===date)return result[report]
   }catch{/* Keep other reports and the production dashboard available. */}
   return null
  }))
  return {quality,pending,manpower}
 }
 function metrics(reports,from,to){
  const {quality,pending,manpower}=reports||{}
  const day=from===to,month=from===to.slice(0,8)+'01'
  return [day?quality?.rate:month?quality?.mtdRate:null,day?quality?.lossRate:null,
   day?manpower?.attendance:null,manpower?.working,pending?.ea?.current]
 }
 return {reports,supports,summary,metrics}
})()
