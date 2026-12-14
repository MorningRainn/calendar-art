'use strict'
const $ = selector=>document.querySelector(selector)
const {key,local,shift,week,days,monthStart,pad,remaining}=Garden
const icon = name=>`<i data-lucide="${name}" aria-hidden="true"></i>`
const esc = value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const btn=(a,i,title,id='',cls='tool')=>`<button type="button" class="${cls}" data-action="${a}" data-id="${esc(id)}" title="${title}" aria-label="${title}">${icon(i)}</button>`
const weekday='一二三四五六日'
const stamp=day=>`${local(day).getMonth()+1}月${local(day).getDate()}日`
const modes={focus:'专注',short:'短休息',long:'长休息'}
const nav={today:['sun','今日计划'],calendar:['calendar-days','日历'],tasks:['list-checks','全部任务'],sounds:['audio-lines','环境声'],stats:['chart-no-axes-column','专注统计'],settings:['settings-2','设置']}
const shell=$('#shell'), modal=$('#modal')
let state, broken=false, messageTimer, page='today',today=key(),day=today,filter='open',query='',dragged=''
let confirmAction=null
const drafts=new Map()
function toast(message){
  $('#status').textContent=message
  $('#status').hidden=false
  clearTimeout(messageTimer)
  messageTimer=setTimeout(()=>$('#status').hidden=true,3400)
}
try {
  const saved=window.desktop?desktop.read():JSON.parse(localStorage.getItem('rain-garden'))
  state=saved===null?Garden.fresh():Garden.validate(saved)
} catch {
  state=Garden.fresh()
  broken=true
}
function save(){
  try {
    if (broken) throw Error()
    const text=JSON.stringify(state)
    if (window.desktop) {
      if(!desktop.save(text)) throw Error()
    } else localStorage.setItem('rain-garden', text)
    return true
  } catch {
    toast(broken?'本地数据无法读取，原文件已保留。请导入备份。':'保存失败，请检查可用空间并导出备份')
    return false
  }
}
window.ui={icon,esc,render,save,toast,get data(){return state}}
const refreshIcons=()=>lucide.createIcons({attrs:{'stroke-width':1.8}})
const task=id=>state.tasks.find(t=>t.id===id)
const onDay=d=>state.tasks.filter(t=>t.date===d).sort((a,b)=>a.done-b.done||(a.time||'25').localeCompare(b.time||'25')||b.priority-a.priority)
const records=d=>state.sessions.filter(s=>s.date===d)
const minutes=arr=>arr.reduce((v,r)=>v+r.minutes,0)
const percent=(x,y)=>y?Math.round(x*100/y):0
function sidebar(){
  const link=id=>`<button class="nav-item ${id===page?'active':''}" data-action="nav" data-id="${id}">${icon(nav[id][0])}${nav[id][1]}${id==='today'&&onDay(today).some(t=>!t.done)?`<small>${onDay(today).filter(t=>!t.done).length}</small>`:''}</button>`
  return `<aside><div class="brand"><img src="icon.png" alt=""><strong>雨庭</strong></div>
    <nav>${['today','calendar','tasks','sounds','stats'].map(link).join('')}</nav>
    <div class="spacer"></div>${state.timer.started&&page!=='today'?`<button id="mini" data-action="nav" data-id="today">${icon('timer')}<span class="clock"></span></button>`:''}
    ${link('settings')}</aside>`
}
function row(t,showDate=false){
  const count=state.sessions.filter(r=>r.taskId===t.id).length
  return `<div class="task ${t.done?'done':''} ${t.id===state.selected?'chosen':''}" draggable="true" data-task="${t.id}">
    ${btn('toggle',t.done?'circle-check':'circle',t.done?'重新打开':'完成任务',t.id,'tool mark p'+t.priority)}
    <button class="task-body" data-action="edit" data-id="${t.id}" title="${esc(t.title)}"><strong>${esc(t.title)}</strong>
    <small>${showDate?`<span class="${t.date<today&&!t.done?'late':''}">${t.date}</span>`:''}
    ${t.time?icon('clock-3')+t.time:''}${icon('timer')}${count} / ${t.estimate}
    ${t.priority?`<span class="prio p${t.priority}">${t.priority===2?'重要':'优先'}</span>`:''}${t.note?icon('notebook-text'):''}</small></button>
    ${t.done?'':btn('focus','play','开始这项任务',t.id,'tool launch')}
    ${btn('edit','ellipsis','编辑任务',t.id)}</div>`
}
function empty(label){
  return `<div class="empty">${icon('list-checks')}<span>${label}</span></div>`
}
function quick(){
  return `<form id="quick"><button type="submit" title="添加任务" aria-label="添加任务">${icon('plus')}</button><input name="title" maxlength="120" placeholder="添加任务" aria-label="添加任务" autocomplete="off" value="${esc(drafts.get(day)||'')}">
    ${btn('add','sliders-horizontal','详细安排')}</form>`
}
function taskList(list,withDate=false){
  const done=list.filter(t=>t.done)
  const pending=list.filter(t=>!t.done)
  return `${pending.map(t=>row(t,withDate)).join('')}
    ${!list.length?empty('暂无任务'):''}
    ${done.length?`<details><summary>已完成 · ${done.length}</summary>${done.map(t=>row(t,withDate)).join('')}</details>`:''}`
}
function planner(){
  const list=onDay(day),done=list.filter(t=>t.done).length
  const late=state.tasks.filter(t=>!t.done&&t.date<today).length
  return `<section class="agenda">
  <div class="heading"><h1>${day===today?'今日计划':stamp(day)+'计划'}</h1>
    <div class="controls">${day!==today?'<button class="plain" data-action="today">今天</button>':''}
    ${btn('week-prev','chevron-left','上一周')}${btn('week-next','chevron-right','下一周')}</div>
  </div>
  <div class="sub">${day.slice(0,4)}年${stamp(day)} · 星期${weekday[(local(day).getDay()+6)%7]}</div>
  <div class="week">${days(week(day),7).map((d,i)=>`<button class="${d===day?'pick':''} ${d===today?'now':''}" data-action="date" data-id="${d}" data-drop="${d}"><small>${weekday[i]}</small><b>${local(d).getDate()}</b><em class="${onDay(d).some(x=>!x.done)?'dot':''}"></em></button>`).join('')}</div>
  <div class="heading"><h2>任务清单</h2><span class="sub">${done} / ${list.length} 已完成</span></div>
  <div class="line"><i style="width:${percent(done,list.length)}%"></i></div>
  ${quick()}
  ${late&&day===today?`<button class="late more" data-action="late">${icon('alarm-clock')}${late} 项已过期${icon('chevron-right')}</button>`:''}
  ${taskList(list)}</section>`
}
function timer(){
  const t=state.timer, current=task(state.selected), logs=records(today)
  const options=state.tasks.filter(x=>!x.done||x.id===state.selected)
  return `<section class="timer">
    <div class="segments">${Object.entries(modes).map(([id,v])=>`<button class="${t.mode===id?'on':''}" data-action="mode" data-id="${id}">${v}</button>`).join('')}</div>
    <div class="dial"><div><div class="clock"></div><span>第 ${t.cycle+1} 轮 · ${modes[t.mode]}</span></div></div>
    <label class="binding">${icon('circle-dot')}<span>${esc(current?.title||'自由专注')}</span>${icon('chevron-down')}
    <select id="bind" aria-label="关联任务"><option value="">自由专注</option>${options.map(x=>`<option value="${x.id}" ${x.id===state.selected?'selected':''}>${esc(x.title)} · ${stamp(x.date)}</option>`).join('')}</select></label>
    <div class="controls timer-buttons">${btn('reset','rotate-ccw','重置计时')}
    <button class="primary go" data-action="start">${icon(t.end?'pause':'play')}${t.end?'暂停':t.started?'继续':t.mode==='focus'?'开始专注':'开始休息'}</button>
    ${btn('skip','skip-forward',t.mode==='focus'?'跳到短休息':'跳过休息')}</div>
    <div class="totals">今日专注 <b>${logs.length}</b> 次 <span></span><b>${minutes(logs)}</b> 分钟</div>
    <img class="valley" src="valley.png" alt=""></section>`
}
const addBtn=`<button data-action="add" class="primary">${icon('plus')}新建任务</button>`
function calendar(){
  const month=monthStart(day)
  const grid=days(week(month),42)
  return `<section class="wide"><div class="heading"><h1>${month.slice(0,4)} 年 ${local(month).getMonth()+1} 月</h1>
    <div class="controls">${btn('prev','chevron-left','上月')}<button class="plain" data-action="today">今天</button>${btn('next','chevron-right','下月')}${addBtn}</div></div>
    <div class="cal-body"><div class="cal"><div class="weeknames">${[...weekday].map(d=>`<span>周${d}</span>`).join('')}</div>
      <div class="grid">${grid.map(d=>{
        const items=onDay(d)
        return `<button data-action="date" data-id="${d}" data-drop="${d}" class="day ${d===day?'pick':''} ${d===today?'now':''} ${d.slice(0,7)!==day.slice(0,7)?'muted':''}"><b>${local(d).getDate()}</b>
        ${items.slice(0,2).map(x=>`<span class="p${x.priority} ${x.done?'done':''}" draggable="true" data-task="${x.id}" title="${esc(x.title)}">${esc(x.title)}</span>`).join('')}
        ${items.length>2?`<small>+${items.length-2}</small>`:''}</button>`
      }).join('')}</div></div>
      <section class="side-list"><h2>${stamp(day)} · 周${weekday[(local(day).getDay()+6)%7]}</h2>${quick()}${taskList(onDay(day))}</section>
    </div></section>`
}
function allTasks(){
  return `<section class="wide"><div class="heading"><h1>全部任务</h1>${addBtn}</div>
  <div class="heading filters"><div class="segments">${Object.entries({open:'未完成',late:'已过期',done:'已完成',all:'全部'}).map(([k,v])=>`<button class="${filter===k?'on':''}" data-action="filter" data-id="${k}">${v}</button>`).join('')}</div>
  <label class="search">${icon('search')}<input id="query" placeholder="搜索任务和备注" aria-label="搜索任务" value="${esc(query)}"></label></div>
  <div id="found">${found()}</div></section>`
}
function found(){
  const list=state.tasks.filter(t=>(filter==='all'||(filter==='open'&&!t.done)||(filter==='late'&&!t.done&&t.date<today)||(filter==='done'&&t.done))
    &&(t.title+' '+t.note).toLowerCase().includes(query.toLowerCase())).sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time))
  return list.map(t=>row(t,true)).join('')||empty('没有符合条件的任务')
}
function stats(){
  const range=days(shift(today,-6),7), daily=range.map(d=>minutes(records(d)))
  const max=Math.max(1,...daily)
  const recent=state.sessions.filter(r=>range.includes(r.date)).reverse()
  return `<section class="wide"><h1>专注统计</h1><div class="numbers">
    ${[['今日专注',minutes(records(today)),'分钟'],['近七天',minutes(recent),'分钟'],['近七天番茄',recent.length,'个'],['累计专注',minutes(state.sessions),'分钟']].map(a=>`<div><div class="sub">${a[0]}</div><b>${a[1]}</b>${a[2]}</div>`).join('')}</div>
    <h2>最近七天</h2><div class="bars">${range.map((d,i)=>`<div><strong>${daily[i]}</strong><div style="height:${Math.max(2,120*daily[i]/max)}px"></div><span>${d===today?'今天':stamp(d)}</span></div>`).join('')}</div>
    <h2>专注记录</h2>${recent.map(r=>`<div class="record"><span>${stamp(r.date)}　${new Date(r.at).toTimeString().slice(0,5)}</span><strong>${esc(r.title)}</strong><b>${r.minutes} 分钟</b></div>`).join('')||empty('近七天暂无专注记录')}</section>`
}
function settings(){
  const p=state.prefs
  return `<section class="wide prefs"><h1>设置</h1><form id="prefs"><h2>番茄钟</h2>
    <div class="fields">${Object.keys(modes).map(m=>`<label>${modes[m]}时长（分钟）<input required type="number" min="1" max="120" name="${m}" value="${p[m]}"></label>`).join('')}</div>
    <label class="check"><input type="checkbox" name="chime" ${p.chime?'checked':''}>结束提示音</label>
    <label class="check"><input type="checkbox" name="notify" ${p.notify?'checked':''}>桌面通知</label>
    <button class="primary">${icon('check')}保存设置</button></form>
    <h2>本地数据</h2><div class="controls">
    <button class="plain" data-action="backup">${icon('download')}导出备份</button>
    <button class="plain" data-action="import">${icon('upload')}恢复备份</button></div>
    <p class="sub">雨庭　1.0.0　·　MIT</p></section>`
}
function render(){
  const views={today:()=>planner()+timer(),calendar,tasks:allTasks,stats,settings,sounds:()=>mixer.panel()}
  const y=$('main')?.scrollTop||0
  shell.innerHTML=`${sidebar()}<main class="page-${page}">${views[page]()}</main><footer>${mixer.bar()}</footer>`
  $('main').scrollTop=y
  refreshIcons()
  updateClock()
}
function navigate(id){
  if(page!==id||id==='today') day=today
  page=id
  if($('main')) $('main').scrollTop=0
  render()
}
function pop(body){
  modal.innerHTML=body
  refreshIcons()
  if(!modal.open)modal.showModal()
}
function ask(title,then,label='确定'){
  confirmAction=then
  pop(`<h2>${esc(title)}</h2><div class="controls end"><button data-action="close" class="plain">取消</button><button class="primary" data-action="confirm">${label}</button></div>`)
}
function edit(id='',title=''){
  const t=task(id)||{title,date:day,time:'',priority:0,estimate:1,note:''}
  pop(`<form id="edit" data-id="${id}"><div class="heading"><h2>${id?'编辑任务':'新建任务'}</h2>${btn('close','x','关闭')}</div>
    <label>任务名称<input autofocus required name="title" maxlength="120" value="${esc(t.title)}" placeholder="要完成什么？"></label>
    <div class="fields"><label>计划日期<input type="date" required name="date" min="1000-01-01" max="9998-12-31" value="${t.date}"></label><label>计划时间<input type="time" name="time" value="${t.time}"></label></div>
    <div class="fields"><label>预计番茄数<input type="number" required min="1" max="24" name="estimate" value="${t.estimate}"></label><label>优先级<select name="priority">${['普通','优先','重要'].map((x,i)=>`<option value="${i}" ${t.priority===i?'selected':''}>${x}</option>`).join('')}</select></label></div>
    <label>备注<textarea name="note" maxlength="2000" rows="3">${esc(t.note)}</textarea></label>
    <div class="controls end">${id?btn('delete','trash-2','删除任务',id,'tool danger'):''}<div class="spacer"></div><button type="button" data-action="close" class="plain">取消</button><button class="primary">保存任务</button></div></form>`)
}
function create(values){
  const t={id:crypto.randomUUID(),title:'',date:day,estimate:1,note:'',priority:0,done:false,time:'',...values}
  state.tasks.push(t)
  return t
}
function finishChange(){
  save()
  render()
}
document.addEventListener('submit',e=>{
  e.preventDefault()
  const form=e.target
  const v=Object.fromEntries(new FormData(form))
  if(form.id==='prefs'){
    for (const id of Object.keys(modes)) state.prefs[id]=Number(v[id])
    state.prefs.chime=!!v.chime
    state.prefs.notify=!!v.notify
    if(!state.timer.started) Garden.reset(state)
    if(save()) toast(state.timer.started?'设置已保存，下轮生效':'设置已保存')
    render()
    return
  }
  if(!['quick','edit'].includes(form.id)) return
  if(!v.title.trim()) return form.elements.title.focus()
  v.title=v.title.trim()
  if(form.id==='quick'){
    create(v)
    drafts.delete(day)
    finishChange()
    $('#quick input')?.focus()
    return
  }
  v.priority=Number(v.priority)
  v.estimate=Number(v.estimate)
  const old=task(form.dataset.id)
  if(old) Object.assign(old,v)
  else { create(v); drafts.delete(day) }
  day=v.date
  modal.close()
  if(page==='tasks'){filter='all';query=''}
  finishChange()
})
function replaceTimer(fn){
  if(state.timer.started) ask('结束当前计时并切换？本轮不会计入统计。',fn,'切换')
  else fn()
}
async function backup(){
  try{
    const data=JSON.stringify(state,null,2)
    if(window.desktop){
      if(await desktop.backup(data))toast('备份已导出')
    }else{
      const a=document.createElement('a')
      a.href=URL.createObjectURL(new Blob([data],{type:'application/json'}))
      a.download='rain-garden.json'
      a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),3000)
    }
  }catch{toast('未能导出，请检查保存路径')}
}
$('#restore').onchange=async e=>{
  const file=e.target.files[0]
  e.target.value=''
  if(!file)return
  try{
    if(file.size>10000000)throw Error()
    const next=Garden.validate(JSON.parse(await file.text()))
    ask(`用备份中的 ${next.tasks.length} 项任务和 ${next.sessions.length} 条专注记录替换当前数据？`,()=>{
      const previous=state, wasBroken=broken
      mixer.stop()
      state=next
      broken=false
      if(!save()){state=previous;broken=wasBroken;return}
      drafts.clear()
      navigate('today')
      toast('已恢复备份')
    },'恢复')
  }catch{toast('无法读取备份，原有数据未更改')}
}
document.addEventListener('click',e=>{
  const el=e.target.closest('[data-action]')
  if(!el)return
  const {action:a,id}=el.dataset
  if(a.startsWith('mix-'))return mixer.handle(a,el)
  if(a==='nav')return navigate(id)
  if(a==='close')return modal.close()
  if(a==='confirm'){modal.close();return confirmAction?.()}
  if(a==='backup')return backup()
  if(a==='import')return $('#restore').click()
  if(a==='add')return edit('',$('#quick input')?.value||'')
  if(a==='edit')return edit(id)
  if(a==='delete')return ask('删除这项任务？已完成的专注记录会保留。',()=>{
    state.tasks=state.tasks.filter(t=>t.id!==id)
    if(state.selected===id)state.selected=''
    finishChange()
  },'删除')
  if(a==='toggle'){
    const t=task(id)
    t.done=!t.done
    if(t.done&&state.selected===id&&!state.timer.started)state.selected=''
    return finishChange()
  }
  if(a==='focus')return replaceTimer(()=>{
    state.selected=id
    Garden.reset(state,'focus')
    Garden.toggle(state.timer)
    page='today'
    day=task(id).date
    finishChange()
  })
  if(a==='mode'&&id!==state.timer.mode)return replaceTimer(()=>{Garden.reset(state,id);finishChange()})
  if(a==='reset'||a==='skip'){
    const mode=a==='reset'?state.timer.mode:state.timer.mode==='focus'?'short':'focus'
    const reset=()=>{Garden.reset(state,mode);finishChange()}
    if(state.timer.started)return ask('放弃当前计时？本轮不会计入统计。',reset,'确定')
    return reset()
  }
  if(a==='start'){
    if(!tick())Garden.toggle(state.timer)
    return finishChange()
  }
  if(a==='date') day=id
  if(a==='today') day=today
  if(a==='week-next'||a==='week-prev') day=shift(day,a==='week-next'?7:-7)
  if(a==='prev'||a==='next')day=monthStart(day,a==='prev'?-1:1)
  if(a==='filter')filter=id
  if(a==='late'){filter='late';query='';return navigate('tasks')}
  render()
})
document.addEventListener('input',e=>{
  if(e.target.closest('#quick'))drafts.set(day,e.target.value)
  if(e.target.id==='query'){
    query=e.target.value
    $('#found').innerHTML=found()
    refreshIcons()
  } else if(e.target.dataset.mix) mixer.input(e.target)
})
document.addEventListener('change',e=>{
  if(e.target.id!=='bind')return
  const next=e.target.value
  e.target.value=state.selected
  const switchTo=()=>{state.selected=next;finishChange()}
  if(state.timer.started&&state.timer.mode==='focus')ask('将本轮专注归到所选任务？',switchTo,'确认')
  else switchTo()
})
document.addEventListener('dragstart',e=>{
  dragged=e.target.closest('[data-task]')?.dataset.task||''
  if(dragged)e.dataTransfer.setData('text/plain',dragged)
})
document.addEventListener('dragover',e=>{
  const dst=e.target.closest('[data-drop]')
  if(!dst||!dragged)return
  e.preventDefault()
  dst.classList.add('over')
})
document.addEventListener('dragleave',e=>e.target.closest('[data-drop]')?.classList.remove('over'))
document.addEventListener('dragend',()=>{
  dragged=''
  document.querySelectorAll('.over').forEach(el=>el.classList.remove('over'))
})
document.addEventListener('drop',e=>{
  e.preventDefault()
  const target=e.target.closest('[data-drop]')?.dataset.drop
  if(!target||!task(dragged))return
  task(dragged).date=day=target
  dragged=''
  finishChange()
  toast('已安排到'+stamp(day))
})
function updateClock(){
  const t=state.timer, left=remaining(t),sec=Math.ceil(left/1000)
  const label=pad(Math.floor(sec/60))+':'+pad(sec%60)
  document.querySelectorAll('.clock').forEach(el=>el.textContent=label)
  $('.dial')?.style.setProperty('--progress',percent(left,t.total)+'%')
  document.title=t.started?label+' · '+modes[t.mode]+' · 雨庭':'雨庭'
}
function tick(){
  const old=today
  today=key()
  if(day===old&&old!==today)day=today
  const result=Garden.complete(state)
  if(result){
    const message=result==='focus'?`本轮专注完成，休息 ${state.timer.total/60000} 分钟吧`:'休息结束，可以开始下一轮了'
    if(task(state.selected)?.done)state.selected=''
    toast(message)
    if(state.prefs.chime)soundEngine.chime().catch(()=>toast('提示音播放失败'))
    if(state.prefs.notify)window.desktop?.notify('雨庭',message)
    finishChange()
  }else if(old!==today)render()
  else updateClock()
  mixer.tick()
  return result
}
render()
if(broken)toast('读取失败，原文件已保留。请在设置中恢复备份。')
tick()
setInterval(tick,1000)
