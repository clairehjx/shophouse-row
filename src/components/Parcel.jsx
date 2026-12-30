import { useEffect, useRef, useState } from 'react';
import ItemSprite from './ItemSprite.jsx';
import api from '../data/api.js';
import { resolveItem } from '../pixel/items.js';
import { sfx } from '../audio/soundtrack.js';

// Opening what turned up at your door
export default function Parcel({ player, onClose }) {
  const [got, setGot] = useState(null), [left, setLeft] = useState(0), [busy, setBusy] = useState(true), started = useRef(false);
  async function open() {
    setBusy(true);
    try {
      const r = await api.openParcel(player.id); if (!r.ok) { onClose(); return; }
      sfx('parcel'); setGot(r); setLeft((await api.getToday(player.id)).parcels);
    } catch (e) { onClose(); throw e; } finally { setBusy(false); }
  }
  useEffect(() => { if (!started.current) { started.current = true; open(); } }); // once, even when React runs effects twice
  useEffect(() => { const key = (e) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key); });
  const it = got && resolveItem(got.itemId);
  return (
    <div className="veil !items-center">
      <div className="panel pop p-6 w-full max-w-sm text-center" role="dialog" aria-label="A parcel">
        {!it ? <p className="heading">Opening…</p> : (
          <div key={got.itemId + left}>
            <div className="card grid place-items-center min-h-[150px] mb-4"><div className="bob"><ItemSprite id={got.itemId} scale={it.category === 'furniture' ? 4 : 7} /></div></div>
            <h2 className="heading">{it.name}</h2>
            <p className="mt-1 mb-5">{got.fresh ? 'New in your album! ' : ''}{it.category === 'furniture' ? 'It’s in your bag. Find it a spot under Decorate.' : 'It’s in your bag, and on the shelf for friends to see.'}</p>
          </div>
        )}
        <div className="flex justify-center gap-2">
          {left > 0 && <button type="button" className="btn btn-main" disabled={busy} onClick={open}>Open the next one</button>}
          <button type="button" className="btn" onClick={onClose}>{left > 0 ? 'Later' : 'Close'}</button>
        </div>
      </div>
    </div>
  );
}
