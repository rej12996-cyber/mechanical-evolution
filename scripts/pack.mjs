import fs from 'node:fs'
import path from 'node:path'
import { createPackage } from '@electron/asar'
import rcedit from 'rcedit'
import electron from 'electron'

if (process.platform !== 'win32' || process.arch !== 'x64') throw new Error('请在 Windows x64 环境构建')
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'))
const { productName: title, version } = pkg
const dir = path.resolve('release', '机械进化论')
const stage = path.resolve('.stage')
if (fs.existsSync(stage) && fs.realpathSync(stage) !== stage) throw new Error('暂存目录无效')
fs.rmSync(stage, { recursive: true, force: true })
fs.mkdirSync(stage, { recursive: true })
fs.mkdirSync(dir, { recursive: true })
const runtime = path.dirname(electron)
for (const name of fs.readdirSync(runtime)) {
  if (['resources', 'locales', 'version', 'electron.exe'].includes(name)) continue
  fs.cpSync(path.join(runtime, name), path.join(dir, name), { recursive: true })
}
fs.mkdirSync(path.join(dir, 'locales'), { recursive: true })
for (const language of ['zh-CN', 'zh-TW', 'en-US']) {
  const name = language + '.pak'
  fs.copyFileSync(path.join(runtime, 'locales', name), path.join(dir, 'locales', name))
}
fs.mkdirSync(path.join(dir, 'resources'), { recursive: true })
const exe = path.join(dir, title + '.exe')
fs.copyFileSync(path.join(runtime, 'electron.exe'), exe)
await rcedit(exe, {
  'file-version': version,
  'product-version': version,
  icon: path.resolve('app/icon.ico'),
  'version-string': {
    ProductName: title,
    FileDescription: title,
    OriginalFilename: title + '.exe',
    InternalName: 'MechEvolution',
    CompanyName: 'Mechanical Evolution',
    LegalCopyright: 'Mechanical Evolution 1.0',
  },
})
for (const name of ['dist', 'app']) fs.cpSync(name, path.join(stage, name), { recursive: true })
fs.copyFileSync('package.json', path.join(stage, 'package.json'))
await createPackage(stage, path.join(dir, 'resources/app.asar'))
const attrib = ['React 及组件依赖许可 / UI licenses']
for (const p of ['react', 'react-dom', 'scheduler', 'lucide-react']) {
  attrib.push('\n' + p + '\n', fs.readFileSync('node_modules/' + p + '/LICENSE', 'utf8'))
}
fs.writeFileSync(path.join(dir, '第三方许可.txt'), attrib.join('\r\n'))
if (fs.existsSync('docs')) fs.cpSync('docs', path.join(dir, '文档'), { recursive: true })
if (fs.existsSync('快速上手.txt')) fs.copyFileSync('快速上手.txt', path.join(dir, '快速上手.txt'))
console.log('已生成', exe)
