/** Distances in metres, seconds, y up. Array indices identify nodes. */
export type Kind = 'joint' | 'grip' | 'wheel'
export type LinkKind = 'bone' | 'spring' | 'muscle'
export type Part = {
  x: number
  y: number
  r: number
  kind: Kind
  locked?: boolean
  rpm?: number
  mass?: number
}
export type Link = {
  a: number
  b: number
  kind: LinkKind
  amp?: number
  phase?: number
  freq?: number
  feedback?: number
  locked?: boolean
}
export type Body = { name: string; color: string; nodes: Part[]; links: Link[]; hz: number }
export type Track = {
  id: string
  name: string
  desc: string
  gravity: number
  friction: number
  wind: number
  seed: number
}
export type Result = { distance: number; energy: number; jump: number; speed: number; stable: boolean }
export interface Pose {
  x: ArrayLike<number>
  y: ArrayLike<number>
  angle: ArrayLike<number>
  touch: ArrayLike<number>
  cx: number
  cy: number
  time: number
}
export type Goal = 'distance' | 'efficiency' | 'jump'
export type Config = {
  track: Track
  secondary?: Track
  mode: 'brain' | 'both'
  goal: Goal
  size: number
  mutation: number
  duration: number
  seed: number
}
/** Zero-based ranks into the sorted population of the named generation. */
export type Ancestor = [generation: number, rank: number]
export type Candidate = {
  body: Body
  fitness: number
  result: Result
  origin: string
  secondary?: Result
  ancestor?: Ancestor
  donor?: Ancestor
}
export type Checkpoint = {
  state: number
  stalled: number
  archive: { at: Ancestor; candidate?: Candidate }[]
}
export type Generation = {
  index: number
  best: Candidate
  mean: number
  diversity: number
  population: Candidate[]
  baseline?: Candidate
  checkpoint?: Checkpoint
}
export type Camera = { w: number; h: number; scale: number; cx: number; cy: number }
