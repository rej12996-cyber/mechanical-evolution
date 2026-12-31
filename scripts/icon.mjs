// Run with "node scripts/icon.mjs". Regeneration needs local Edge or Chrome.
// The supplied multi-resolution .ico is already usable for offline packaging.
import { writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import toIcon from 'png-to-ico'

const sizes = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256]

/** Front view of the yellow optical head used on the starter machine.
 * The smaller Windows shell sizes get a simplified grille and larger optics. */
function renderIcon(size) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const c = canvas.getContext('2d')
  c.scale(2, 2)
  const tiny = size < 32,
    detail = size >= 48
  const ink = '#07121e',
    orange = '#de6a15',
    yellow = '#ffb627',
    bright = '#ffef9e',
    aqua = '#74fff0'
  function grad(y, b, ...colors) {
    const g = c.createLinearGradient(0, y, 0, b)
    colors.forEach((s, i) => g.addColorStop(i / (colors.length - 1), s))
    return g
  }
  function disk(x, y, r, p) {
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.fillStyle = p
    c.fill()
  }
  function panel(x, y, w, h, r, p) {
    c.beginPath()
    c.roundRect(x, y, w, h, r)
    c.fillStyle = p
    c.fill()
  }
  function poly(p, ...v) {
    c.beginPath()
    c.moveTo(v[0], v[1])
    for (let i = 2; i < v.length; i += 2) c.lineTo(v[i], v[i + 1])
    c.closePath()
    c.fillStyle = p
    c.fill()
  }
  function halo(x, y, r, p) {
    const g = c.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, p)
    g.addColorStop(1, p.slice(0, 7) + '00')
    disk(x, y, r, g)
  }
  panel(2, 2, 252, 252, 54, grad(0, 256, '#486374', '#193043', ink))
  panel(5, 6, 246, 242, 51, grad(0, 256, '#193a4a', '#0d1e2e', ink))
  halo(134, 92, 167, '#43cfff49')
  poly(ink, 77, 70, 51, 29, 61, 23, 90, 65)
  poly('#698693', 78, 65, 56, 29, 60, 27, 85, 63)
  disk(56, 27, 14, ink)
  disk(56, 27, 9, aqua)
  halo(56, 27, 25, '#63ffea98')
  const steel = grad(65, 192, '#afcad0', '#4c687c', '#233849', '#0e1724')
  const enamel = grad(35, 207, '#fffbcc', '#ffd14a', yellow, '#ffae1e', orange)
  disk(128, 137, 105, ink)
  disk(128, 134, 100, steel)
  disk(128, 134, 91, ink)
  for (let i = 0; i < 2; i++) {
    c.save()
    if (i) {
      c.translate(256, 0)
      c.scale(-1, 1)
    }
    panel(11, 93, 43, 84, 13, ink)
    panel(17, 98, 30, 73, 8, steel)
    panel(17, 104, 23, 52, 8, yellow)
    if (detail) {
      disk(27, 127, 7, ink)
      disk(27, 126, 4, '#ff6742')
      panel(21, 143, 11, 3, 1, orange)
    }
    c.restore()
  }
  disk(128, 131, 88, enamel)
  poly(bright, 44, 113, 51, 89, 73, 64, 94, 53, 131, 45, 168, 54, 186, 66, 158, 56, 123, 53, 96, 61, 68, 78)
  const shell = [
    34, 99, 60, 76, 128, 62, 195, 76, 222, 99, 222, 162, 186, 198, 158, 218, 98, 218, 70, 198, 34, 162,
  ]
  poly(ink, ...shell)
  poly(
    enamel,
    39,
    102,
    63,
    81,
    128,
    68,
    192,
    81,
    217,
    102,
    217,
    159,
    182,
    194,
    154,
    212,
    102,
    212,
    74,
    194,
    39,
    159,
  )
  poly('#fff3ac', 43, 104, 64, 82, 128, 69, 193, 82, 210, 99, 184, 89, 128, 77, 69, 89)
  if (detail) {
    for (const x of [71, 185]) {
      disk(x, 92, 4, orange)
      disk(x, 91, 3, ink)
    }
    poly(orange, 115, 75, 122, 73, 118, 85, 112, 86)
    poly(orange, 129, 73, 136, 75, 132, 84, 126, 84)
  }
  poly('#ffc14c', 43, 110, 63, 97, 193, 97, 213, 110, 213, 155, 186, 187, 70, 187, 43, 155)
  poly(ink, 43, 106, 63, 93, 193, 93, 213, 106, 213, 151, 186, 181, 70, 181, 43, 151)
  poly('#213b4c', 48, 110, 66, 98, 190, 98, 208, 110, 208, 149, 184, 175, 72, 175, 48, 149)
  poly('#041122', 54, 113, 68, 103, 188, 103, 202, 113, 202, 146, 181, 169, 75, 169, 54, 146)
  poly('#2f5260', 56, 114, 70, 104, 184, 104, 137, 107, 63, 115)
  for (const x of [94, 162]) {
    const w = tiny ? 29 : 20
    halo(x, 135, 48, '#28fff595')
    panel(x - w / 2, 111, w, 47, 6, aqua)
    if (detail) panel(x - 7, 114, 14, 39, 4, '#edfff9')
  }
  if (!tiny)
    for (let i = 0; i < 3; i++) {
      const x = 104 + i * 17
      poly(bright, x, 203, x + 8, 190, x + 19, 190, x + 11, 203)
      poly(ink, x, 200, x + 8, 187, x + 19, 187, x + 11, 200)
    }
  // Supersample the custom shell artwork, then halve until close to the target.
  let source = canvas
  while (source.width > size) {
    const out = document.createElement('canvas')
    out.width = out.height = Math.max(size, source.width / 2)
    const brush = out.getContext('2d')
    brush.imageSmoothingQuality = 'high'
    brush.drawImage(source, 0, 0, out.width, out.height)
    source = out
  }
  return source.toDataURL().split(',')[1]
}

const browser = await chromium
  .launch({ channel: 'msedge', headless: true })
  .catch(() => chromium.launch({ channel: 'chrome', headless: true }))
try {
  const page = await browser.newPage()
  const images = []
  for (const size of sizes) images.push(Buffer.from(await page.evaluate(renderIcon, size), 'base64'))
  const bytes = await toIcon(images)
  await writeFile(new URL('../app/icon.ico', import.meta.url), bytes)
  console.log('app/icon.ico', sizes.join(', '), 'px')
} finally {
  await browser.close()
}
