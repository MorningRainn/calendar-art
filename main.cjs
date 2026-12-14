const {app, BrowserWindow, Notification, ipcMain, Menu, dialog} = require('electron')
const path = require('node:path')
const fs = require('node:fs')

app.setName('Rain Garden')
app.setAppUserModelId('MorningRainn.RainGarden')
if (process.env.RAIN_GARDEN_TEST_DIR && !app.isPackaged) {
  app.setPath('userData', process.env.RAIN_GARDEN_TEST_DIR)
}
const dataFile = path.join(app.getPath('userData'), 'garden.json')
let win
function show() {
  if (!win || win.isDestroyed()) return
  if (win.isMinimized()) win.restore()
  win.show()
  win.focus()
}
function launch() {
  Menu.setApplicationMenu(null)
  win = new BrowserWindow({
    title: '雨庭', width: 1220, height: 824, minWidth: 960, minHeight: 690,
    show: false, backgroundColor: '#f7f9f8', icon: path.join(__dirname, 'app/icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'), sandbox: true,
      nodeIntegration: false, contextIsolation: true, backgroundThrottling: false
    }
  })
  win.webContents.setWindowOpenHandler(() => ({action:'deny'}))
  win.webContents.on('will-navigate', e => e.preventDefault())
  win.webContents.session.setPermissionRequestHandler((_wc, _perm, done) => done(false))
  win.once('ready-to-show', show)
  win.loadFile(path.join(__dirname, 'app/index.html'))
}
if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', show)
  app.whenReady().then(launch)
  app.on('window-all-closed', () => app.quit())
}
function readData() {
  try {
    if (!fs.existsSync(dataFile)) return null
    return JSON.parse(fs.readFileSync(dataFile, 'utf8'))
  } catch {
    return {error:true}
  }
}
ipcMain.on('read', event => { event.returnValue = readData() })
ipcMain.on('save', (event, text) => {
  try {
    if (typeof text !== 'string' || text.length > 10000000) throw Error()
    JSON.parse(text)
    const tmp = dataFile + '.tmp'
    fs.writeFileSync(tmp, text, {encoding:'utf8', flush:true})
    if (fs.existsSync(dataFile)) fs.copyFileSync(dataFile, dataFile + '.bak')
    fs.renameSync(tmp, dataFile)
    event.returnValue = true
  } catch {
    event.returnValue = false
  }
})
ipcMain.handle('export', async (_event, text) => {
  const pick = await dialog.showSaveDialog(win, {defaultPath:'rain-garden.json',filters:[{name:'JSON',extensions:['json']}]})
  if (pick.canceled) return false
  fs.writeFileSync(pick.filePath, text, 'utf8')
  return true
})
ipcMain.on('notify', (_event, title, body) => {
  if (Notification.isSupported()) {
    const message = new Notification({title,body,silent:true,icon:path.join(__dirname,'app/icon.png')})
    message.on('click',show)
    message.show()
  }
  if (!win.isFocused()) win.flashFrame(true)
})
