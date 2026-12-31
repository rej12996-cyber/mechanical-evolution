import './physics.test'
import './evolution.test'
import test from 'node:test'
import assert from 'node:assert/strict'
import { parseBody, share, geometry, issue, removeNode, missions, medal, restriction } from '../src/model'
import { attach, readPNG } from '../src/share'
import { presets } from '../src/sim/presets'
import { simulate } from '../src/sim/physics'
import { wild } from '../src/sim/tracks'
test('JSON 与 PNG 私有块均能复现陌生地形成绩，拒绝损坏数据', () => {
  for (const b of presets) {
    const png = new Uint8Array(20)
    png.set([137, 80, 78, 71, 13, 10, 26, 10])
    png.set([73, 69, 78, 68], 12)
    const card = attach(png.buffer, b)
    for (const body of [parseBody(share(b)), readPNG(card.buffer)]) {
      const t = wild(3075)
      assert.deepEqual(simulate(b, t, 6), simulate(body, t, 6))
    }
    card[19] ^= 5
    assert.throws(() => readPNG(card.buffer))
  }
})
test('拒绝不连通、重叠、自连接、重复、非法和超界作品', () => {
  for (const fn of [
    (b: any) => (b.links = []),
    (b: any) => (b.nodes[1] = b.nodes[0]),
    (b: any) => (b.links[0].a = b.links[0].b),
    (b: any) => b.links.push(b.links[0]),
    (b: any) => (b.nodes[0].kind = 'unknown'),
    (b: any) => (b.links[0].phase = Infinity),
    (b: any) => (b.nodes[0].mass = -1),
  ]) {
    const b = structuredClone(presets[0])
    fn(b)
    if (b.links[0]?.phase === Infinity) b.links[0].phase = 100
    assert.throws(() => parseBody(share(b)))
  }
})
test('删除部件保留其余节点间的连接，关卡限制和奖牌一致', () => {
  const b = structuredClone(presets[1])
  removeNode(b, 0)
  assert.equal(geometry(b) || issue(b), '')
  const ms = missions()
  assert.equal(ms.length, 10)
  assert.ok(restriction(ms[1], b))
  for (const m of ms) assert.equal(medal(m, m.limits[2]), 3)
})
