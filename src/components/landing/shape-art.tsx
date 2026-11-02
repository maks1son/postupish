type ShapeKind = 'orbit' | 'sphere' | 'ribbon' | 'infinity' | 'fold' | 'black'

/** Decorative, code-native shapes; no stock claims or external image requests. */
export function ShapeArt({ kind, className = '' }: { kind: ShapeKind; className?: string }) {
  return (
    <div className={`shape-art shape-${kind} ${className}`} aria-hidden="true">
      {kind === 'orbit' && <><i className="orbit-ring ring-one" /><i className="orbit-ring ring-two" /><i className="orbit-core" /></>}
      {kind === 'sphere' && <><i className="sphere-main" /><i className="sphere-satellite" /><i className="sphere-halo" /></>}
      {kind === 'ribbon' && <><i className="ribbon-strip ribbon-one" /><i className="ribbon-strip ribbon-two" /><i className="ribbon-strip ribbon-three" /></>}
      {kind === 'infinity' && <><i className="infinity-loop loop-one" /><i className="infinity-loop loop-two" /></>}
      {kind === 'fold' && <><i className="fold-sheet sheet-one" /><i className="fold-sheet sheet-two" /><i className="fold-sheet sheet-three" /></>}
      {kind === 'black' && <><i className="black-main" /><i className="black-satellite" /></>}
    </div>
  )
}
