import type { Body } from './core'
import { parseBody, share } from './model'
import { drawWorld } from './art/world'
import { drawCreature } from './art/creature'
import { Sim } from './sim/physics'
import { tracks } from './sim/tracks'
import { bounds } from './model'
const codec = new TextEncoder(),
  decode = new TextDecoder()
function crc(data: Uint8Array) {
  let n = -1
  for (const byte of data) {
    n ^= byte
    for (let i = 0; i < 8; i++) n = (n >>> 1) ^ (n & 1 ? 0xedb88320 : 0)
  }
  return (n ^ -1) >>> 0
}
// PNG private ancillary chunk. A regular image viewer ignores the genome.
export function attach(png: ArrayBuffer, body: Body) {
  const src = new Uint8Array(png),
    text = codec.encode('meCh' + share(body))
  const buf = new Uint8Array(src.length + text.length + 8),
    u = new DataView(buf.buffer)
  const end = src.length - 12
  buf.set(src.subarray(0, end))
  u.setUint32(end, text.length - 4)
  buf.set(text, end + 4)
  u.setUint32(end + 4 + text.length, crc(text))
  buf.set(src.subarray(end), end + 8 + text.length)
  return buf
}
export function readPNG(raw: ArrayBuffer) {
  const bytes = new Uint8Array(raw),
    u = new DataView(raw)
  if (u.getUint32(0) !== 0x89504e47) throw Error('不是 PNG 图片')
  for (let offset = 8; offset < raw.byteLength - 11;) {
    const n = u.getUint32(offset)
    if (offset + n + 12 > raw.byteLength) break
    const block = bytes.subarray(offset + 4, offset + 8 + n)
    if (
      decode.decode(block.subarray(0, 4)) === 'meCh' &&
      n < 100000 &&
      crc(block) === u.getUint32(offset + 8 + n)
    )
      return parseBody(decode.decode(block.subarray(4)))
    offset += n + 12
  }
  throw Error('图片没有完整机械数据，请使用未压缩的原图')
}
export function renderPoster(body: Body) {
  const el = document.createElement('canvas'),
    w = (el.width = 1500),
    h = (el.height = 1000)
  const c = el.getContext('2d')!,
    track = tracks[0],
    sim = new Sim(body, track)
  const box = bounds(body),
    scale = Math.min((w * 0.67) / box.w, (h * 0.49) / box.h)
  const cam = { w, h, scale, cx: (Math.min(...sim.x) + Math.max(...sim.x)) / 2, cy: 235 / scale }
  drawWorld(c, cam, track, 4, false)
  drawCreature(c, cam, body, sim)
  const shade = c.createLinearGradient(0, 0, 0, h)
  shade.addColorStop(0, '#061526ab')
  shade.addColorStop(0.29, '#06152600')
  shade.addColorStop(0.7, '#06152600')
  shade.addColorStop(1, '#061526')
  c.fillStyle = shade
  c.fillRect(0, 0, w, h)
  c.fillStyle = '#ffbd3b'
  c.fillRect(70, 58, 9, 37)
  c.fillStyle = '#f1faff'
  c.font = 'bold 32px Microsoft YaHei'
  c.fillText('机械进化论', 100, 88)
  c.font = 'bold 21px Bahnschrift'
  c.fillText('MECHANICAL  EVOLUTION     /     BLUEPRINT', 300, 86)
  c.font = 'bold 74px Microsoft YaHei'
  c.fillText(body.name, 70, 202, 1300)
  c.font = 'bold 40px Bahnschrift'
  c.fillText(body.nodes.length + '   /   ' + body.links.length, 70, 884)
  c.fillText(body.hz.toFixed(2) + ' Hz', 340, 884)
  c.fillText(box.w.toFixed(2) + ' × ' + box.h.toFixed(2) + ' m', 640, 884)
  c.font = '22px Microsoft YaHei'
  c.fillStyle = '#afd1da'
  c.fillText('节点 / 连杆', 70, 930)
  c.fillText('全局节律', 340, 930)
  c.fillText('机体尺寸', 640, 930)
  c.fillStyle = '#ffbe43'
  c.fillText('在「机库」中导入此 PNG 原图', 1080, 930)
  return el
}
export async function poster(body: Body) {
  const el = renderPoster(body)
  const blob = await new Promise<Blob>((ok, no) => el.toBlob((b) => (b ? ok(b) : no(Error('图片生成失败')))))
  return new Blob([attach(await blob.arrayBuffer(), body)], { type: 'image/png' })
}
