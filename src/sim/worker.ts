import type { Body, Config, Generation } from '../core'
import { Evolution } from './evolution'

type Request = { type: 'start'; body: Body; config: Config; resume?: Generation } | { type: 'next' }
let run: Evolution | undefined

// Exactly one step per request. A slow viewer can't accumulate a queue of
// finished populations, and the UI may suspend or terminate the worker at will.
self.onmessage = ({ data }: MessageEvent<Request>) => {
  if (data.type === 'start') run = new Evolution(data.body, data.config, data.resume)
  if (run && (data.type === 'start' || data.type === 'next')) self.postMessage(run.next())
}
