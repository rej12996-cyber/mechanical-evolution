import type { Generation } from './core'
import type { Family } from './model'
const conn = new Promise<IDBDatabase>((resolve, reject) => {
  const req = indexedDB.open('mech-evolution-v1', 1)
  req.onupgradeneeded = () => {
    req.result.createObjectStore('runs')
    req.result.createObjectStore('generations')
  }
  req.onsuccess = () => resolve(req.result)
  req.onerror = () => reject(req.error)
})
const range = (id: string) => IDBKeyRange.bound([id, 0], [id, Number.MAX_SAFE_INTEGER])
async function read<T>(store: string, r?: IDBKeyRange): Promise<T[]> {
  const db = await conn
  return new Promise((resolve, reject) => {
    const req = db.transaction(store).objectStore(store).getAll(r)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}
export const list = () => read<Family>('runs')
export const history = (id: string) => read<Generation>('generations', range(id))
export async function persist(f: Family, g?: Generation, previous?: Generation, remove = false) {
  const db = await conn
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(['runs', 'generations'], 'readwrite'),
      runs = tx.objectStore('runs'),
      gens = tx.objectStore('generations')
    if (remove) {
      runs.delete(f.id)
      gens.delete(range(f.id))
    } else {
      runs.put(f, f.id)
      if (previous) gens.put({ ...previous, checkpoint: undefined }, [f.id, previous.index])
      if (g) gens.put(g, [f.id, g.index])
    }
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error)
  })
}
export async function latest(id: string, count: number): Promise<Generation | undefined> {
  const db = await conn
  return new Promise((resolve, reject) => {
    const req = db.transaction('generations').objectStore('generations').get([id, count])
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}
