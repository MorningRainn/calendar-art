const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('desktop',{
  read:()=>ipcRenderer.sendSync('read'),
  save:text=>ipcRenderer.sendSync('save',text),
  backup:text=>ipcRenderer.invoke('export',text),
  notify:(title,body)=>ipcRenderer.send('notify',String(title),String(body))
})
