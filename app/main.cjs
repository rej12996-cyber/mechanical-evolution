const { app, BrowserWindow, Menu, session, ipcMain, screen } = require('electron')
const path = require('node:path')
app.setName('机械进化论')
app.setPath('userData', process.env.MECH_QA_PROFILE || path.join(app.getPath('appData'), '机械进化论'))
if (!app.requestSingleInstanceLock()) app.quit()
else {
  let win
  app.on('second-instance', () => {
    if (win) {
      win.restore()
      win.focus()
    }
  })
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null)
    const { width, height } = screen.getPrimaryDisplay().workAreaSize
    const zoom = Math.min(1, width / 1080, (height - 42) / 700)
    session.defaultSession.setPermissionRequestHandler((_w, _p, reply) => reply(false))
    session.defaultSession.on('will-download', (_, item) => {
      item.setSaveDialogOptions({ title: '保存作品', defaultPath: item.getFilename() })
    })
    win = new BrowserWindow({
      width: Math.min(width, 1480),
      height: Math.min(height - 42, 910),
      minWidth: Math.floor(1040 * zoom),
      minHeight: Math.floor(690 * zoom),
      useContentSize: true,
      backgroundColor: '#08121a',
      icon: path.join(__dirname, 'icon.ico'),
      show: false,
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        zoomFactor: zoom,
        preload: path.join(__dirname, 'preload.cjs'),
      },
    })
    ipcMain.on('fullscreen', () => win.setFullScreen(!win.isFullScreen()))
    ipcMain.on('quit', () => win.close())
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    win.webContents.on('will-navigate', (e) => e.preventDefault())
    win.once('ready-to-show', () => {
      win.maximize()
      win.show()
    })
    win.loadFile(path.join(__dirname, '../dist/index.html'))
  })
  app.on('window-all-closed', () => app.quit())
}
