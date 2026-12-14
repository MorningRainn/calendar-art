const fs=require('node:fs')
const path=require('node:path')
const root=path.resolve(__dirname,'..')
const from=path.join(root,'node_modules/electron/dist')
const out=path.join(root,'dist/RainGarden')
const dest=path.join(out,'resources/app')
if(process.platform!=='win32'||!fs.existsSync(path.join(from,'electron.exe'))) throw Error('Install Electron on Windows first')
if(fs.existsSync(out)) throw Error('Move the existing dist/RainGarden build before packaging again.')
fs.mkdirSync(dest,{recursive:true})
for(const file of [...fs.readdirSync(path.join(root,'app')).map(name=>'app/'+name),'package.json','main.cjs','preload.cjs','LICENSE',
  'node_modules/lucide/dist/umd/lucide.min.js','node_modules/lucide/LICENSE']){
  const target=path.join(dest,file)
  fs.mkdirSync(path.dirname(target),{recursive:true})
  fs.copyFileSync(path.join(root,file),target)
}
console.log('Application files ready')
fs.cpSync(from,out,{recursive:true,filter:file=>path.basename(file)!=='default_app.asar'})
fs.renameSync(path.join(out,'electron.exe'),path.join(out,'RainGarden.exe'))
for(const file of ['app/index.html','main.cjs','app/ui.js','node_modules/lucide/dist/umd/lucide.min.js']){
  if(!fs.statSync(path.join(dest,file)).size) throw Error('Missing '+file)
}
console.log(path.join(out,'RainGarden.exe'))
