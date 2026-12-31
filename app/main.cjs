const {app, BrowserWindow, Menu, session, ipcMain} = require('electron')
const path = require('node:path')
app.setName('机械进化论')
if (process.env.MECH_QA_PROFILE) app.setPath('userData',process.env.MECH_QA_PROFILE)
if (!app.requestSingleInstanceLock()) app.quit()
else {
 let win
 app.on('second-instance',()=>{ if (win) {win.restore();win.focus()} })
 app.whenReady().then(()=>{
  Menu.setApplicationMenu(null)
  session.defaultSession.setPermissionRequestHandler((_w,_p,reply)=>reply(false))
  session.defaultSession.on('will-download',(_,item)=>{
    item.setSaveDialogOptions({title:'保存作品', defaultPath:item.getFilename()})
  })
  win = new BrowserWindow({
    width:1480,height:910,minWidth:1040,minHeight:690, useContentSize:true, backgroundColor:'#08121a',
    icon:path.join(__dirname,'icon.ico'),show:false,
    webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true,preload:path.join(__dirname,'preload.cjs')}
  })
  ipcMain.on('fullscreen',()=>win.setFullScreen(!win.isFullScreen()))
  ipcMain.on('quit',()=>win.close())
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
  win.webContents.on('will-navigate',e=>e.preventDefault())
  win.once('ready-to-show',()=>{win.maximize();win.show()})
  win.loadFile(path.join(__dirname,'../dist/index.html'))
 })
 app.on('window-all-closed',()=>app.quit())
}
