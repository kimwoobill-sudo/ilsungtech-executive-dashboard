(() => {
  const screenBar = document.getElementById('screen')
  const choices = {A:'Executive Light', B:'Premium Dark', C:'Hybrid'}
  const preferences = {work:'C', tv:'B'}
  const key = mode => 'ilsung.theme.' + mode
  for (const mode of Object.keys(preferences)) {
    try {
      const value = localStorage.getItem(key(mode))
      if (Object.hasOwn(choices,value)) preferences[mode] = value
    } catch { /* Private browsing can disable storage. */ }
  }
  function picker(mode) {
    const select = document.createElement('select')
    select.className = 'themePicker'
    select.setAttribute('aria-label', mode === 'tv' ? 'Giao diện TV' : 'Giao diện làm việc')
    for (const [id,name] of Object.entries(choices)) select.add(new Option(id+' · '+name,id))
    select.value = preferences[mode]
    select.onchange = () => {
      preferences[mode] = select.value
      try { localStorage.setItem(key(mode),select.value) } catch {}
      apply()
    }
    return select
  }
  const tv = picker('tv')
  document.querySelector('main header .primary').before(picker('work'))
  function apply() {
    document.documentElement.dataset.theme = preferences[screenBar.hidden ? 'work' : 'tv']
    if (!screenBar.hidden && screenBar.lastElementChild && !tv.isConnected)
      screenBar.lastElementChild.before(tv)
  }
  new MutationObserver(apply).observe(screenBar,{childList:true,attributes:true,attributeFilter:['hidden']})
  apply()
})()
