const test = require('node:test')
const assert = require('node:assert/strict')
const g = require('../app/core.js')
test('month and week boundaries including local leap day',()=>{
  assert.equal(g.monthStart('2026-01-31',1),'2026-02-01')
  assert.equal(g.week('2026-01-01'),'2025-12-29')
  assert.equal(g.shift('2024-02-28',1),'2024-02-29')
})
test('pause, restart and catch up exactly once at scheduled end',()=>{
  const s=g.fresh(), start=new Date(2026,11,14,23,50).getTime()
  g.toggle(s.timer,start)
  g.toggle(s.timer,start+2000)
  assert.equal(g.remaining(s.timer,start+60000),1498000)
  g.toggle(s.timer,start+100000)
  const saved=g.validate(JSON.parse(JSON.stringify(s)))
  assert.equal(g.complete(saved,start+100000),null)
  assert.equal(g.complete(saved,start+86400000),'focus')
  assert.equal(g.complete(saved,start+86400000),null)
  assert.equal(saved.sessions.length,1)
  assert.equal(saved.sessions[0].date,'2026-12-15')
  assert.equal(saved.timer.mode,'short')
})
test('every fourth focus uses a long break, breaks do not count',()=>{
  const s=g.fresh()
  let now=Date.now()
  for(let i=1;i<=8;i++){
    g.toggle(s.timer,now)
    now=s.timer.end
    g.complete(s,now)
    assert.equal(s.timer.mode,i%4?'short':'long')
    g.toggle(s.timer,now)
    now=s.timer.end
    g.complete(s,now)
    assert.equal(s.sessions.length,i)
    assert.equal(s.timer.mode,'focus')
  }
})
test('validate backups before replacing local data',()=>{
  const s=g.fresh()
  assert.equal(g.validate(s),s)
  for(const v of [{}, {...s,selected:'missing'}, {...s,tasks:[{}]}, {...s,timer:{...s.timer,end:-1}}]){
    assert.throws(()=>g.validate(v))
  }
})
