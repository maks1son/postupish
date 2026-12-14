import type * as THREE from 'three'
export type PersonalKind = 'plus' | 'overview' | 'welcome' | 'profile' | 'portfolio' | 'documents'
export type DeskKind = 'opportunities' | 'applications' | 'calendar'
export type Kind = PersonalKind | DeskKind
export type LiveProps = { kind:Kind; value?:number; count?:number; revision?:string|number; completed?:boolean; className?:string }
export type Signals = { value:number; count:number; phase:number; completed:boolean; direction:number; reduced:boolean; compact:boolean }
export type Piece = { group:THREE.Group; openingTime?:number; update:(t:number, dt:number, state:Signals)=>void; dispose?:()=>void }

export type LiveMount = {
  update: (next: LiveProps) => void
  suspend: (stop: boolean, manualPause?: boolean) => void
  dispose: () => void
}
