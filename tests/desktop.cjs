'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { _electron: electron } = require('playwright')
const root = path.resolve(__dirname, '..')
const results = path.join(root, 'test-results')
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rain-garden-desktop-'))
const saved = () => JSON.parse(fs.readFileSync(path.join(tmp, 'garden.json'), 'utf8'))
const errors = []
let app, page

const at = selector => page.locator(selector)
const action = (a,id) => '[data-action="'+a+'"]'+(id===undefined?'':'[data-id="'+id+'"]')
const click = (a,id) => at(action(a,id)).click()
const row = title => at('.task').filter({hasText:title})

async function layout(id) {
  await at('main.page-'+id+' h1').waitFor()
  const info = await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.all([...document.images].map(img=>img.decode()))
    const main = document.querySelector('main')
    const overflow = [document.documentElement,document.body,...document.querySelectorAll('#shell,main,footer,aside')]
      .filter(el=>el.scrollWidth>el.clientWidth+1)
      .map(el=>[el.tagName,el.className,el.scrollWidth,el.clientWidth])
    return {overflow,text:main.innerText.trim().length,width:main.clientWidth,height:main.clientHeight}
  })
  assert.ok(info.text>10 && info.width>400 && info.height>300,id+' empty or too small '+JSON.stringify(info))
  assert.deepEqual(info.overflow,[],id+' overflow '+JSON.stringify(info.overflow))
  assert.deepEqual(errors,[])
}

async function nav(id) {
  await at('aside '+action('nav',id)).first().click()
  await layout(id)
}

async function shot(id) {
  await at('#status').waitFor({state:'hidden'})
  await page.mouse.move(2,2)
  await layout(id)
  const png = await page.screenshot({path:path.join(results,id+'.png'),animations:'disabled',caret:'hide'})
  assert.ok(png.length>8000,id+' screenshot is unexpectedly small')
}

async function launch() {
  const env = {...process.env,RAIN_GARDEN_TEST_DIR:tmp}
  delete env.ELECTRON_RUN_AS_NODE
  app = await electron.launch({
    executablePath:require('electron'),cwd:root,args:['--mute-audio',root],env,timeout:20000
  })
  const config = await app.evaluate(({app})=>({dir:app.getPath('userData'),packaged:app.isPackaged}))
  assert.deepEqual(config,{dir:tmp,packaged:false})
  page = await app.firstWindow({timeout:15000})
  page.setDefaultTimeout(7500)
  page.on('pageerror',err=>errors.push(err.message))
  await page.waitForLoadState('load')
  await page.waitForFunction(()=>document.visibilityState==='visible')
  assert.ok(page.url().endsWith('/app/index.html'))
  assert.equal(await page.evaluate(()=>typeof window.desktop?.read),'function')
  await layout('today')
}

async function quick(title) {
  const input=at('#quick input')
  await input.fill(title)
  await input.press('Enter')
  await row(title).waitFor()
}

async function details(title,time,priority,estimate,note='') {
  await at('#edit [name="title"]').fill(title)
  await at('#edit [name="time"]').fill(time)
  await at('#edit [name="priority"]').selectOption(priority)
  await at('#edit [name="estimate"]').fill(estimate)
  await at('#edit [name="note"]').fill(note)
  await at('#edit .primary').click()
  await row(title).waitFor()
}

const first='整理本周阅读笔记'
const second='完成产品原型初稿'
const third='傍晚散步'

async function tasks() {
  assert.equal(await at('.task').count(),0)
  assert.equal(await at('.dial .clock').innerText(),'25:00')
  await click('add')
  await details(first,'09:30','2','2','梳理重点章节')
  await quick('原型')
  await row('原型').locator('.task-body').click()
  await details(second,'14:00','1','3')
  await quick(third)
  assert.deepEqual(await at('.task strong').allTextContents(),[first,second,third])
  await at('#bind').selectOption(saved().tasks[0].id)
  await shot('today')
  await nav('calendar')
  assert.equal(await at('.grid .day').count(),42)
  const today=await at('.grid .now').getAttribute('data-id')
  const dates=await at('.grid .day').evaluateAll(els=>els.map(el=>el.dataset.id))
  const index=dates.indexOf(today)
  const offset=Number(today.slice(-2))<=15?1:-1
  const cell=d=>at('.grid '+action('date',d))
  const target=dates[index+offset*2]
  await quick('整理会议纪要')
  await row('整理会议纪要').locator('.task-body').click()
  const meeting='同步设计进展'
  await details(meeting,'10:30','1','1')
  await cell(today).locator('[data-task]').filter({hasText:meeting}).dragTo(cell(target))
  await cell(target).getByText(meeting).waitFor()
  assert.equal(saved().tasks.find(t=>t.title===meeting).date,target)
  await row(meeting).waitFor()
  for(const [delta,title] of [[1,'图书馆还书'],[4,'周末骑行'],[8,'项目复盘'],[11,'整理照片']]){
    await cell(dates[index+offset*delta]).click()
    await quick(title)
  }
  await click('today')
  assert.equal(await at('.side-list .task').count(),3)
  await shot('calendar')
  await click('next')
  assert.equal(await at('.grid .now.pick').count(),0)
  await click('prev')
  await click('today')
  await nav('tasks')
  await at('#query').fill('重点章节')
  assert.deepEqual(await at('#found strong').allTextContents(),[first])
  await at('#query').fill('')
  await row(third).locator(action('toggle')).click()
  await click('filter','done')
  assert.deepEqual(await at('#found strong').allTextContents(),[third])
  await row(third).locator(action('toggle')).click()
  assert.equal(await at('#found .task').count(),0)
  console.log('PASS create, edit, drag, search and complete tasks')
}

async function focus() {
  await nav('settings')
  await at('#prefs [name="notify"]').uncheck()
  await at('#prefs [name="chime"]').uncheck()
  await at('#prefs [name="focus"]').fill('1')
  await at('#prefs .primary').click()
  await nav('today')
  assert.equal(await at('.dial .clock').innerText(),'01:00')
  await row(first).locator(action('focus')).click()
  await page.waitForFunction(()=>document.querySelector('.dial .clock').textContent==='00:59' ||
    document.querySelector('.dial .clock').textContent==='00:58')
  await click('start')
  assert.equal(await at('.go').innerText(),'继续')
  const left=await at('.dial .clock').innerText()
  const paused=saved()
  assert.ok(paused.timer.started && !paused.timer.end && paused.timer.left<60000)
  await app.close()
  await launch()
  assert.deepEqual(saved(),paused)
  assert.equal(await at('.go').innerText(),'继续')
  assert.equal(await at('.dial .clock').innerText(),left)
  assert.equal(await at('#bind').inputValue(),paused.selected)
  const noon=new Date()
  noon.setHours(12,0,0,0)
  // Advance the renderer clock, keeping real timer callbacks and disk persistence.
  await page.clock.setFixedTime(noon)
  await click('start')
  const end=saved().timer.end
  assert.equal(end,noon.getTime()+paused.timer.left)
  await page.clock.setFixedTime(new Date(end+1000))
  await at('.timer .on').filter({hasText:'短休息'}).waitFor()
  await nav('stats')
  assert.deepEqual(await at('.numbers b').allTextContents(),['1','1','1','1'])
  assert.deepEqual(await at('.record strong').allTextContents(),[first])
  assert.equal(saved().sessions[0].taskId,paused.selected)
  await nav('today')
  await click('skip')
  assert.equal(await at('.dial .clock').innerText(),'01:00')
  assert.equal(saved().sessions.length,1)
  console.log('PASS paused timer restored after app relaunch, completion and statistics')
}

async function sounds() {
  await nav('sounds')
  assert.equal(await at('.mix-track').count(),6)
  const play=at('main '+action('mix-play'))
  await click('mix-scene','1')
  assert.equal(await play.getAttribute('aria-label'),'暂停环境声')
  await click('mix-time','25')
  await shot('sounds')
  await click('mix-channel','rain')
  await at('input[data-mix="rain"]').fill('32')
  await at('main input[data-mix="volume"]').fill('41')
  assert.equal(await at('footer input[data-mix="volume"]').inputValue(),'41')
  await at('footer '+action('mix-mute')).click()
  assert.equal(await at('main input[data-mix="volume"]').inputValue(),'0')
  await at('main '+action('mix-mute')).click()
  assert.equal(saved().mix.volume,41)
  await click('mix-name')
  await at('[data-mix="draft"]').fill('林间雨声')
  await click('mix-save')
  await click('mix-scene','2')
  await click('mix-favorite','0')
  assert.equal(await at('.mix-now-name').innerText(),'林间雨声')
  assert.equal(saved().mix.levels.rain,32)
  await play.click()
  assert.equal(await play.getAttribute('aria-label'),'播放环境声')
  await play.click()
  await page.clock.setFixedTime(new Date((await page.evaluate(()=>Date.now()))+25*60000+1000))
  await at('main [aria-label="播放环境声"]').waitFor()
  assert.equal(await at('[data-mix-clock]').innerText(),'25 分钟')
  console.log('PASS sound presets, channels, volume, favorites and auto-stop')
}

async function backups() {
  const file=path.join(tmp,'export.json')
  await nav('settings')
  // Stub only the OS save picker. The IPC handler writes the real file.
  await app.evaluate(({dialog},filePath)=>{
    dialog.showSaveDialog=async()=>({canceled:false,filePath})
  },file)
  await click('backup')
  await at('#status').filter({hasText:'备份已导出'}).waitFor()
  const expected=JSON.parse(fs.readFileSync(file,'utf8'))
  assert.deepEqual(expected,saved())
  await nav('today')
  await row(first).locator('.task-body').click()
  await click('delete')
  await click('confirm')
  const reduced=saved()
  assert.equal(reduced.tasks.length,expected.tasks.length-1)
  assert.deepEqual(reduced.sessions,expected.sessions)
  await nav('settings')
  const pick=async input=>{
    const opened=page.waitForEvent('filechooser')
    await click('import')
    await (await opened).setFiles(input)
  }
  await pick({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{}')})
  await at('#status').filter({hasText:'无法读取备份'}).waitFor()
  assert.deepEqual(saved(),reduced)
  await pick(file)
  await click('close')
  assert.deepEqual(saved(),reduced)
  await pick(file)
  await click('confirm')
  await row(first).waitFor()
  assert.deepEqual(saved(),expected)
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(tmp,'garden.json.bak'),'utf8')),reduced)
  console.log('PASS export, invalid and cancelled imports, backup restore and local safety copy')
}

async function run() {
  try {
    fs.mkdirSync(results,{recursive:true})
    await launch()
    await tasks()
    await focus()
    await sounds()
    await backups()
    await app.evaluate(({BrowserWindow})=>{
      const win=BrowserWindow.getAllWindows()[0]
      win.setSize(...win.getMinimumSize())
    })
    for(const id of ['today','calendar','tasks','stats','sounds','settings']) await nav(id)
    assert.deepEqual(errors,[])
    console.log('PASS all six views fit the minimum window width')
  } finally {
    if(app) await app.close()
    fs.rmSync(tmp,{recursive:true,force:true,maxRetries:5,retryDelay:200})
  }
}
run().catch(error=>{console.error(error,...errors);process.exitCode=1})
