import { useEffect, useRef, useState } from 'react';
import Controls from '../components/Controls.jsx';
import api from '../data/api.js';
import { setCreationsRegistry } from '../pixel/items.js';
import { SHOP_TYPE_MAP, streetIndex } from '../pixel/shophouse.js';

// Walking along the street. The drawing is in world/street.js; this loads who's there and what the buttons do.
export default function Street({ world, me, startAt, active, today, onParcel, toast, onEnter, onPanel, onEscape }) {
  const [players, setPlayers] = useState([]);
  const [shops, setShops] = useState({});
  const [near, setNear] = useState(null);
  const [jump, setJump] = useState(false);
  const placed = useRef(false), handlers = useRef({}); handlers.current = { onEnter, onPanel, onParcel, toast };

  useEffect(() => {
    let alive = true;
    const load = async () => {
      if (document.hidden && placed.current) return;
      const [ps, list, tiles] = await Promise.all([api.listPlayers(), api.listShops(), api.getCreations()]); if (!alive) return;
      setCreationsRegistry(Object.fromEntries(tiles.map((c) => [c.id, c]))); // a home-made picture can be in a shop window
      const byOwner = Object.fromEntries(list.map((s) => [s.ownerId, s]));
      ps.sort((a, b) => streetIndex(a.id) - streetIndex(b.id));
      setPlayers(ps); setShops(byOwner);
      world.street.set({ players: ps, shops: byOwner, me });
      if (!placed.current) { placed.current = true; if (startAt?.startsWith('#')) world.street.go(startAt.slice(1)); else world.street.place(startAt || me.id); world.show('street'); }
    };
    Object.assign(world.on, { near: setNear, enter: (p) => handlers.current.onEnter(p), act: (what) => { const h = handlers.current; if (what === 'parcel') h.onParcel(); else if (what === 'cat') h.toast('Purrrr.'); else h.onPanel(what); } });
    load();
    const t = setInterval(() => load().catch(() => {}), 30000); // friends come and go
    return () => { alive = false; clearInterval(t); };
  }, [world, me, startAt]);

  const label = near && (near.id === me.id ? 'Enter your shop' : near.shopType ? `Visit ${near.name}` : 'Opening soon');
  return (
    <>
      <Controls world={world} active={active && !jump} onAct={() => near && onEnter(near)} label={label} onEscape={() => (jump ? setJump(false) : onEscape())}>
        <button type="button" className="btn min-h-[52px]" onClick={() => setJump(true)}>All shops</button>
        {near?.id === me.id && today?.parcels > 0 && <button type="button" className="btn btn-main min-h-[52px]" onClick={onParcel}>Open a parcel</button>}
      </Controls>
      {jump && (
        <div className="veil" onClick={() => setJump(false)}>
          <div className="panel pop p-5 w-full max-w-lg max-h-[80vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3"><h2 className="heading">All shops</h2><button type="button" className="btn" onClick={() => setJump(false)}>Close</button></div>
            <div className="grid sm:grid-cols-2 gap-2">
              {players.map((p) => (
                <button key={p.id} type="button" className="btn text-left" disabled={!p.shopType} onClick={() => { setJump(false); onEnter(p); }}>
                  {p.id === me.id ? 'Your shop' : p.name}{p.online && p.id !== me.id && <span className="text-sage"> · online</span>}
                  <small className="block font-medium">{p.shopType ? shops[p.id]?.signText || SHOP_TYPE_MAP[p.shopType]?.name : 'Opening soon'}</small>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
