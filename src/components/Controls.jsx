import { useEffect } from 'react';

const KEYS = { arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0], arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1] };
const busy = (e) => /^(input|textarea|select)$/i.test(e.target.tagName || '') || e.ctrlKey || e.metaKey || e.altKey;

// Walking with the keyboard or the on-screen pad, and Space or Enter to use what's nearby. Works for the street and the shops.
export default function Controls({ world, active, onAct, onEscape, label, children }) {
  useEffect(() => {
    if (!active) return undefined;
    const held = new Set();
    const steer = () => { let x = 0, z = 0; for (const k of held) { x += KEYS[k][0]; z += KEYS[k][1]; } world.steer(Math.sign(x), Math.sign(z)); };
    const down = (e) => {
      const k = e.key.toLowerCase(); if (busy(e)) return;
      if (KEYS[k]) { e.preventDefault(); held.add(k); steer(); }
    };
    const up = (e) => { if (held.delete(e.key.toLowerCase())) steer(); };
    const drop = () => { held.clear(); steer(); };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', drop);
    return () => { drop(); window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', drop); };
  }, [world, active]);

  useEffect(() => {
    const key = (e) => {
      if (busy(e) && e.key !== 'Escape') return;
      if (e.key === 'Escape') onEscape?.();
      else if (active && (e.key === ' ' || e.key === 'Enter') && e.target.tagName !== 'BUTTON' && !e.repeat) { e.preventDefault(); onAct?.(); }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  if (!active) return null;
  const hold = (x, z, name, turn) => (
    <button type="button" aria-label={`Walk ${name}`}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); world.steer(x, z); }}
      onPointerUp={() => world.steer(0, 0)} onPointerCancel={() => world.steer(0, 0)} onContextMenu={(e) => e.preventDefault()}>
      <span style={{ transform: `rotate(${turn}deg)` }}><i style={{ display: 'block' }} /></span>
    </button>
  );
  return (
    <div className="foot">
      <div className="pad">
        <span />{hold(0, -1, 'up', 0)}<span />
        {hold(-1, 0, 'left', -90)}{hold(0, 1, 'down', 180)}{hold(1, 0, 'right', 90)}
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        {children}
        {label && <button type="button" className="btn btn-go" onClick={onAct}>{label}</button>}
      </div>
    </div>
  );
}
