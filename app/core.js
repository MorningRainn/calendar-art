'use strict'
const Garden = (() => {
  const pad = n => String(n).padStart(2, '0')
  const key = (d=new Date()) => [String(d.getFullYear()).padStart(4,'0'),pad(d.getMonth()+1),pad(d.getDate())].join('-')
  const local = day => new Date(day+'T12:00:00')
  function shift(day,n) {
    const d=local(day)
    d.setDate(d.getDate()+n)
    return key(d)
  }
  function monthStart(day,n=0) {
    const d=local(day)
    d.setMonth(d.getMonth()+n,1)
    return key(d)
  }
  const week = day => shift(day,-((local(day).getDay()+6)%7))
  const days = (day,count) => Array.from({length:count},(_,i)=>shift(day,i))
  const fresh = () => ({
    version:1,tasks:[],sessions:[],mix:{},selected:'',
    prefs:{focus:25,short:5,long:15,notify:true,chime:true},
    timer:{mode:'focus',total:1500000,left:1500000,end:0,cycle:0,started:false}
  })
  function reset(s,mode=s.timer.mode) {
    const total=s.prefs[mode]*60000
    s.timer={mode,total,left:total,end:0,cycle:s.timer.cycle,started:false}
  }
  function remaining(t,now=Date.now()) {
    return t.end ? Math.max(0,Math.min(t.total,t.end-now)) : t.left
  }
  function toggle(t,now=Date.now()) {
    if (t.end) {
      t.left=remaining(t,now)
      t.end=0
    } else {
      t.started=true
      t.end=now+t.left
    }
  }
  function complete(s,now=Date.now()) {
    const t=s.timer
    if (!t.end || now<t.end) return null
    if (t.mode==='focus') {
      const task=s.tasks.find(x=>x.id===s.selected)
      s.sessions.push({date:key(new Date(t.end)),at:t.end,minutes:t.total/60000,
        taskId:task?.id||'',title:task?.title||'自由专注'})
      t.cycle=(t.cycle+1)%4
      reset(s,t.cycle?'short':'long')
    } else reset(s,'focus')
    return t.mode
  }
  function validate(s) {
    const int=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max
    const text=(x,n)=>typeof x==='string'&&x.length<=n
    const id=x=>typeof x==='string'&&/^[a-zA-Z0-9-]{1,64}$/.test(x)
    const date=x=>text(x,10)&&/^\d{4}-\d\d-\d\d$/.test(x)&&key(local(x))===x
    const bool=x=>typeof x==='boolean'
    const time=x=>int(x,0,8640000000000000)
    const ok=x=>{if (!x) throw Error('备份格式错误')}
    ok(s?.version===1 && Array.isArray(s.tasks)&&Array.isArray(s.sessions))
    const ids=new Set()
    for (const t of s.tasks) {
      ok(id(t.id)&&!ids.has(t.id)&&text(t.title,120)&&t.title.trim()&&bool(t.done)
        && date(t.date)&&t.date>='1000-01-01'&&t.date<='9998-12-31'
        &&text(t.note,2000)&&text(t.time,5)&&(!t.time||/^([01]\d|2[0-3]):[0-5]\d$/.test(t.time))
        &&int(t.estimate,1,24)&&int(t.priority,0,2))
      ids.add(t.id)
    }
    ok(s.selected===''||ids.has(s.selected))
    for (const item of s.sessions) {
      ok(date(item.date)&&time(item.at)&&int(item.minutes,1,120)&&text(item.title,120)
        &&(item.taskId===''||id(item.taskId)))
    }
    const p=s.prefs, t=s.timer
    ok(['focus','short','long'].every(k=>int(p[k],1,120))&&bool(p.notify)&&bool(p.chime))
    ok(['focus','short','long'].includes(t.mode)&&int(t.cycle,0,3)&&bool(t.started)
       &&int(t.total,60000,7200000)&&t.total%60000===0&&int(t.left,0,t.total)&&time(t.end)
       &&(!t.end||t.started))
    ok(s.mix&&typeof s.mix==='object'&&!Array.isArray(s.mix))
    return s
  }
  return {pad,key,local,shift,monthStart,week,days,fresh,reset,remaining,toggle,complete,validate}
})()
if(typeof module!=='undefined') module.exports=Garden
