import { useCallback, useEffect, useRef, useState } from 'react';
import Controls from '../components/Controls.jsx';
import ShelfGrid from '../components/ShelfGrid.jsx';
import Setup from './Setup.jsx';
import ItemSprite from '../components/ItemSprite.jsx';
import api from '../data/api.js';
import { STAMPS } from '../data/daily.js';
import { sfx } from '../audio/soundtrack.js';
import { resolveItem, shelfDefForShop, shelfItemsFromInventory, setCreationsRegistry, isFloorTile, isFurniture, rotatePlacement, placeableName } from '../pixel/items.js';

// Inside a shop: yours or a friend's. The room itself is world/room.js.
export default function Shop({ world, owner, me, active, today, arranging, refreshKey, onPanel, onEscape, onLeave, onChanged, toast }) {
  const isOwn = owner.id === me.id;
  const [data, setData] = useState(null); // { shop, ownerInv, myInv }
  const [creations, setCreations] = useState([]);
  const [near, setNear] = useState(null);
  const [talk, setTalk] = useState(null); // shelf, collected or counter
  const [floor, setFloor] = useState('shop');
  const latest = useRef({}); const shown = useRef(false);

  const load = useCallback(async () => {
    const [shop, ownerInv, myInv, crs] = await Promise.all([api.getShop(owner.id), api.getInventory(owner.id), isOwn ? null : api.getInventory(me.id), api.getCreations()]);
    setCreationsRegistry(Object.fromEntries(crs.map((c) => [c.id, c])));
    setCreations(crs);
    // Changes still on their way to the server win over what it just said
    setData((old) => ({ shop: old && saving.current ? old.shop : shop, ownerInv, myInv: myInv || ownerInv }));
  }, [owner.id, me.id, isOwn]);

  // --- Saving your own shop: typing is gathered up, and saves go out one after another ---
  const waiting = useRef({}), timer = useRef(0), chain = useRef(Promise.resolve()), saving = useRef(0);
  const flush = useCallback(() => {
    clearTimeout(timer.current);
    const patch = waiting.current; waiting.current = {};
    if (!Object.keys(patch).length) return chain.current;
    saving.current++;
    chain.current = chain.current.then(() => api.saveShop(owner.id, patch)).catch(() => toast('That didn’t save. Check the internet and try again.')).finally(() => { saving.current--; });
    return chain.current;
  }, [owner.id, toast]);
  const save = useCallback((patch, now) => {
    setData((d) => ({ ...d, shop: { ...d.shop, ...patch } }));
    Object.assign(waiting.current, patch); clearTimeout(timer.current);
    if (now) return flush();
    timer.current = setTimeout(flush, 500); return null;
  }, [flush]);
  useEffect(() => () => { flush(); }, [flush]);

  useEffect(() => { load(); }, [load, refreshKey]);
  useEffect(() => {
    if (!data?.shop) return;
    world.room.set({ owner, shop: data.shop, ownerInv: data.ownerInv, walker: me.avatar, isOwn });
    if (!shown.current) { shown.current = true; world.room.enter(); world.show('room'); }
  }, [world, data, creations, owner, me, isOwn]);

  // Signs the visitor book. Your friend sees it next time they play.
  useEffect(() => { if (!isOwn) api.visitShop(me.id, owner.id).catch(() => {}); }, [isOwn, me.id, owner.id]);

  const goFloor = (f) => { setFloor(f); world.room.floor(f); };
  const act = (what) => {
    if (!what) return;
    if (what === 'door') onLeave();
    else if (what === 'stairs') { if (isOwn || data.shop.upstairsOpen) goFloor('upstairs'); else toast(`Upstairs is private. ${owner.name} lives there.`); } else if (what === 'stairsdown') goFloor('shop');
    else { if (what === 'counter') sfx('bell'); setTalk(what); }
  };
  latest.current.act = act;
  useEffect(() => { Object.assign(world.on, { near: setNear, enter: null, act: (k) => latest.current.act(k), refused: (why) => toast(why === 'door' ? 'Keep the way in clear!' : 'Something is already there.') }); }, [world, toast]);
  const open = active && !talk;
  useEffect(() => { world.setActive(open); }, [world, open]);

  if (!data?.shop) return <p className="toast">{isOwn ? 'Opening your shop…' : 'Knocking…'}</p>;

  const { shop, ownerInv, myInv } = data, shelf = shelfDefForShop(owner.shopType), goods = shelfItemsFromInventory(ownerInv, shelf?.prefix);
  const collected = ownerInv.filter((i) => !goods.includes(i) && !isFloorTile(i.itemId) && !isFurniture(i.itemId));
  const labels = { shelf: shelf?.label || 'Shelf', collected: 'From friends', counter: isOwn ? 'Your counter' : `Talk to ${owner.name}`, door: 'Leave', stairs: isOwn || shop.upstairsOpen ? 'Go upstairs' : 'Private', stairsdown: 'Go downstairs' };

  // --- Arranging ---
  const which = floor === 'shop' ? 'interior' : 'interior2', placed = shop[which] || [];
  const setBag = (ownerInv) => setData((d) => ({ ...d, ownerInv, myInv: ownerInv }));
  const room = {
    async place(itemId, x, y) {
      const now = latest.current; if (!(now.inv.find((i) => i.itemId === itemId)?.qty > 0)) { toast('None left. Put one back in your bag first.'); return; }
      // Show it as used straight away, so fast taps can't place the same one twice
      now.inv = now.inv.map((i) => (i.itemId === itemId ? { ...i, qty: i.qty - 1 } : i)).filter((i) => i.qty > 0);
      now.placed = [...now.placed, { itemId, x, y, rot: 0 }];
      save({ [which]: now.placed }, true); setBag(now.inv); sfx('pop');
      setBag(await api.removeInventoryItem(me.id, itemId, false));
    },
    move(i, x, y) { const now = latest.current; now.placed = now.placed.map((p, j) => (j === i ? { itemId: p.itemId, x, y, rot: p.rot || 0 } : p)); save({ [which]: now.placed }, true); },
    turn(i) { const now = latest.current; if (!now.placed[i]) return; const next = rotatePlacement(now.placed[i], creations); now.placed = now.placed.map((p, j) => (j === i ? next : p)); save({ [which]: now.placed }, true); },
    async pickUp(i) {
      const now = latest.current, it = now.placed[i]; if (!it) return;
      now.placed = now.placed.filter((_, j) => j !== i); save({ [which]: now.placed }, true);
      setBag(await api.addInventoryItem(me.id, it.itemId, 1));
    },
    async clear() {
      const now = latest.current, all = now.placed; now.placed = []; save({ [which]: [] }, true);
      let bag = null; for (const p of all) bag = await api.addInventoryItem(me.id, p.itemId, 1);
      if (bag) setBag(bag);
    },
  };
  latest.current.placed = placed; latest.current.inv = ownerInv;

  async function sendNote(body) { await api.sendMessage(me.id, owner.id, body); toast(`Note left for ${owner.name}.`); onChanged(); }
  async function trade(give, get) { const r = await api.proposeTrade(me.id, owner.id, give, get); toast(r.ok ? `Offer sent to ${owner.name}.` : r.error); onChanged(); }
  async function taste() {
    const r = await api.takeSample(me.id, owner.id); if (r.ok) sfx('parcel');
    toast(r.ok ? `You took home ${placeableName(r.itemId, creations)}.` : r.error); await load(); onChanged();
  }
  async function stamp(id) { await api.visitShop(me.id, owner.id, id); sfx('stamp'); toast(`Stamped in ${owner.name}’s visitor book.`); }
  async function gift(itemId) { const r = await api.giftItem(me.id, owner.id, itemId); toast(r.ok ? `You gave ${owner.name} ${placeableName(itemId, creations)}.` : r.error); await load(); onChanged(); }

  return (
    <>
      <Controls world={world} active={open} onAct={() => act(near)} label={labels[near]}
        onEscape={() => { if (talk) setTalk(null); else if (!active) onEscape(); else if (floor === 'upstairs') goFloor('shop'); else onLeave(); }}>
        <button type="button" className="btn min-h-[52px]" onClick={onLeave}>Street</button>
        {isOwn && <button type="button" className="btn btn-main min-h-[52px]" onClick={() => onPanel('setup')}>Decorate</button>}
      </Controls>
      {isOwn && arranging && (
        <Setup world={world} me={me} shop={shop} inv={ownerInv} creations={creations} floor={floor} onFloor={goFloor} room={room} placed={placed}
          save={save} reload={load} toast={toast} onClose={() => onPanel(null)} />
      )}
      {talk && (
        <Talk key={talk} kind={talk} title={talk === 'counter' && !isOwn ? owner.name : labels[talk]} onClose={() => setTalk(null)}
          {...{ owner, shop, isOwn, goods, collected, myInv, sendNote, trade, gift, stamp, taste, taster: today?.sample }} />
      )}
    </>
  );
}

const Pick = ({ items, value, onChange, label }) => (
  <select value={value || ''} onChange={(e) => onChange(e.target.value)} aria-label={label} className="field min-w-0">
    {items.map(({ itemId, qty }) => <option key={itemId} value={itemId}>{resolveItem(itemId)?.name || itemId} (×{qty})</option>)}
  </select>
);

function Talk({ kind, title, onClose, owner, shop, isOwn, goods, collected, myInv, sendNote, trade, gift, stamp, taste, taster }) {
  const [stamped, setStamped] = useState(null);
  const [note, setNote] = useState(''), [busy, setBusy] = useState(false);
  const [give, setGive] = useState(null), [get, setGet] = useState(null), [present, setPresent] = useState(null);
  // What's picked, or the first thing left once that one is gone
  const from = (v, list) => (list.some((i) => i.itemId === v) ? v : list[0]?.itemId);
  const run = async (work) => { if (busy) return; setBusy(true); try { await work(); } finally { setBusy(false); } };
  return (
    <div className="veil" onClick={onClose}>
      <div className="panel pop p-5 w-full max-w-lg max-h-[84vh] overflow-y-auto" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-3 mb-3"><h2 className="heading">{title}</h2><button type="button" className="btn" onClick={onClose}>Close</button></div>
        {kind === 'shelf' && <ShelfGrid items={goods} empty={isOwn ? 'Nothing on the shelf yet. Add some under Decorate.' : 'Nothing on the shelf yet.'} />}
        {kind === 'shelf' && !isOwn && goods.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="button" className="btn btn-main" disabled={busy || !taster} onClick={() => run(taste)}>Take a free taster</button>
            <small>{taster ? `A surprise from the shelf. ${owner.name} keeps theirs.` : 'You’ve had today’s. There’s another tomorrow.'}</small>
          </div>
        )}
        {kind === 'collected' && <ShelfGrid items={collected} empty={isOwn ? 'Things you trade for or get as gifts go here.' : 'Nothing here yet.'} />}
        {kind === 'counter' && <p className="card font-bold break-words">{shop.greeting || 'Welcome!'}</p>}
        {kind === 'counter' && isOwn && <p className="mt-3">This is what visitors read. Change it under Decorate.</p>}
        {kind === 'counter' && !isOwn && (
          <div className="grid gap-5 mt-5">
            <div>
              <span className="label">Stamp the visitor book</span>
              <div className="flex flex-wrap gap-1.5">{STAMPS.map((id) => <button key={id} type="button" className="stamp" aria-pressed={stamped === id} aria-label={`${resolveItem(id).name} stamp`} disabled={busy} onClick={() => run(async () => { await stamp(id); setStamped(id); })}><ItemSprite id={id} scale={3} /></button>)}</div>
            </div>
            <form onSubmit={(e) => { e.preventDefault(); const text = note.trim(); if (text) run(async () => { await sendNote(text); setNote(''); }); }}>
              <label className="label" htmlFor="note">Leave a note</label>
              <div className="flex gap-2"><input id="note" value={note} maxLength={100} onChange={(e) => setNote(e.target.value)} className="field flex-1" /><button className="btn btn-main" disabled={busy || !note.trim()}>Send</button></div>
            </form>
            {myInv.length > 0 && goods.length > 0 && (
              <div>
                <span className="label">Offer a trade</span>
                <div className="grid sm:grid-cols-2 gap-2">
                  <div><small>You give</small><Pick label="You give" items={myInv} value={from(give, myInv)} onChange={setGive} /></div>
                  <div><small>You get</small><Pick label="You get" items={goods} value={from(get, goods)} onChange={setGet} /></div>
                </div>
                <button type="button" className="btn btn-main mt-2" disabled={busy} onClick={() => run(() => trade(from(give, myInv), from(get, goods)))}>Send offer</button>
              </div>
            )}
            {myInv.length > 0 && (
              <div>
                <span className="label">Give a gift</span>
                <div className="flex gap-2"><Pick label="Gift" items={myInv} value={from(present, myInv)} onChange={setPresent} /><button type="button" className="btn btn-main" disabled={busy} onClick={() => run(() => gift(from(present, myInv)))}>Give</button></div>
                <small>It goes straight to {owner.name}’s bag.</small>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
