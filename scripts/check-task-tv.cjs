const assert=require('node:assert/strict')
module.exports=async function checkTaskTV(page,name){
 const initial=page.viewportSize()
 await page.locator("header .themePicker").selectOption("C")
 for(const id of ["app","live"]) assert.equal(await page.locator("#"+id).evaluate(el=>getComputedStyle(el).backgroundColor),"rgba(0, 0, 0, 0)")
 if(process.env.TV_CAPTURE)await page.screenshot({path:"/tmp/z-"+name+".png"})
 for(const [width,height] of [[1366,768],[1920,1080]]){
  await page.locator('header .primary').click()
  await page.locator("#screen .themePicker").selectOption(width===1366?"B":"C")
  await page.setViewportSize({width,height})
  await page.waitForTimeout(450)
  const state=await page.evaluate(()=>{
   const main=document.querySelector('main'),screen=document.querySelector('#screen')
   const roots=[main,...[...main.querySelectorAll('#live:not([hidden]),#autoPlan section')].map(el=>el.shadowRoot).filter(Boolean)]
   const visible=roots.flatMap(root=>[...root.querySelectorAll('article,canvas,table,svg,.cards,details,section')]).filter(el=>el.checkVisibility()&&el.getBoundingClientRect().width)
   const outside=visible.filter(el=>{
    const box=el.getBoundingClientRect()
    return box.top<screen.offsetHeight-2||box.bottom>innerHeight+2||box.left< -2||box.right>innerWidth+2
   }).map(el=>[el.tagName,el.id,el.className?.baseVal||el.className,el.getBoundingClientRect().toJSON()]).slice(0,3)
   return {outside,count:visible.length,buttons:screen.querySelectorAll('button').length,scale:main.style.getPropertyValue('--tv-scale'),scroll:scrollY}
  })
  console.log('TV',name,width,JSON.stringify(state))
  if(process.env.TV_CAPTURE)await page.screenshot({path:'/tmp/tv-'+name+'-'+width+'.png'})
  await page.setViewportSize(initial)
  await page.locator('#screen button').last().click()
  await page.waitForTimeout(150)
  assert.equal(state.buttons,1)
  assert.equal(state.scroll,0)
  assert.ok(+state.scale>0)
  assert.deepEqual(state.outside,[])
  assert.equal(await page.locator('body.tvTask').count(),0)
 }
}
