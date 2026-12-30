import { useEffect, useRef, useState } from 'react';
import Side from '../components/Side.jsx';
import Placeable from '../components/Placeable.jsx';
import ShelfGrid from '../components/ShelfGrid.jsx';
import PixelEditor from '../components/PixelEditor.jsx';
import api from '../data/api.js';
import { AWNING_COLORS, shade } from '../pixel/shophouse.js';
import { DECOR_ITEMS, FLOOR_TILE_TEMPLATES, SHELF_COLORS, isFloorTile, isFurniture, placeableName, placeableSprite, resolveItem, shelfDefForShop, shelfItemsFromInventory } from '../pixel/items.js';
import { THEMES, defaultThemeFor } from '../pixel/themes.js';

const TABS = [['room', 'Room'], ['front', 'Front'], ['shelf', 'Shelf'], ['tiles', 'Tiles']];
const WALLS = AWNING_COLORS.map((c) => shade(c, 0.72)), ROOFS = AWNING_COLORS.map((c) => shade(c, -0.28));

function Swatches({ label, colors, value, onPick }) {
  return (
    <div className="mb-5"><span className="label">{label}</span>
      <div className="flex flex-wrap gap-1.5">{colors.map((c) => <button key={c} type="button" className="swatch" aria-label={`${label} ${c}`} aria-pressed={value === c} style={{ '--c': c }} onClick={() => onPick(c)}><i /></button>)}</div>
    </div>
  );
}

// Everything you can change about your own shop, with the model showing it as you go.
export default function Setup({ world, me, shop, inv, creations, floor, onFloor, room, placed, save, reload, toast, onClose }) {
  const [tab, setTab] = useState('room');
  const [chosen, setChosen] = useState(null); // from the bag, ready to place
  const [picked, setPicked] = useState(null); // already in the room
  const [name, setName] = useState(''), [color, setColor] = useState(null);
  const now = useRef(room); now.current = room;

  useEffect(() => {
    Object.assign(world.on, { place: (...a) => now.current.place(...a), move: (...a) => now.current.move(...a), pick: setPicked });
    return () => { world.on.pick = null; world.setArranging(false); world.show('room'); world.room.unstick(); };
  }, [world]);
  useEffect(() => { world.show(tab === 'front' ? 'front' : 'room', me.id); if (tab !== 'room') setChosen(null); }, [world, tab, me.id]);
  useEffect(() => { world.setArranging(tab === 'room', chosen); }, [world, tab, chosen]);
  useEffect(() => { if (tab === 'front') world.street.patch(me.id, shop); }, [world, tab, shop, me.id]);
  const left = inv.find((i) => i.itemId === chosen)?.qty || 0;
  useEffect(() => { if (chosen && !left) setChosen(null); }, [chosen, left]);

  const shelf = shelfDefForShop(me.shopType), goods = shelfItemsFromInventory(inv, shelf?.prefix), tiles = inv.filter((i) => isFloorTile(i.itemId));
  const groups = [['Furniture', inv.filter((i) => isFurniture(i.itemId))], ['Floor tiles', tiles], ['Little things', inv.filter((i) => !isFurniture(i.itemId) && !isFloorTile(i.itemId) && resolveItem(i.itemId))]];
  const templates = [...FLOOR_TILE_TEMPLATES, ...tiles.map(({ itemId }) => ({ id: itemId, name: placeableName(itemId, creations), sprite: placeableSprite(itemId, creations) })).filter((t) => t.sprite)];
  const thing = picked !== null ? placed[picked] : null;

  async function addGoods(e) {
    e.preventDefault(); const n = name.trim(); if (!n) return;
    setName(''); await api.addInventoryItem(me.id, `${shelf.prefix}:${n}${color ? `::${color.slice(1)}` : ''}`, 1); await reload();
  }

  return (
    <Side title="Decorate" tray onClose={onClose} head={<div className="strip mr-auto">{TABS.map(([id, label]) => <button key={id} type="button" className="btn" aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>)}</div>}>

      {tab === 'room' && (
        <>
          <div className="card mb-3 min-h-[68px] flex flex-wrap items-center gap-2" aria-live="polite">
            {thing ? (
              <><b className="mr-auto">{placeableName(thing.itemId, creations)}</b><button type="button" className="btn btn-main" onClick={() => room.turn(picked)}>Turn</button><button type="button" className="btn" onClick={() => { room.pickUp(picked); world.room.pick(null); }}>Put in bag</button></>
            ) : <span>{chosen ? <>Tap the floor to put down <b>{placeableName(chosen, creations)}</b>.</> : 'Drag things to move them. Tap one to turn it or take it away.'}</span>}
          </div>
          <div className="strip mb-4">{[['shop', 'Shop floor'], ['upstairs', 'Upstairs']].map(([f, label]) => <button key={f} type="button" className="btn" aria-pressed={floor === f} onClick={() => onFloor(f)}>{label}</button>)}
            {floor === 'upstairs' && <button type="button" className="btn" aria-pressed={!!shop.upstairsOpen} onClick={() => { save({ upstairsOpen: !shop.upstairsOpen }, true); toast(shop.upstairsOpen ? 'Upstairs is private again.' : 'Friends can come upstairs now.'); }}>Friends may come up</button>}</div>
          {groups.map(([label, list]) => list.length > 0 && (
            <div key={label} className="mb-5"><span className="label">{label}</span>
              <div className="strip">{list.map(({ itemId, qty }) => (
                <button key={itemId} type="button" className="tile" aria-pressed={chosen === itemId} title={placeableName(itemId, creations)} aria-label={`${placeableName(itemId, creations)}, ${qty} left`} onClick={() => { world.room.pick(null); setChosen(chosen === itemId ? null : itemId); }}>
                  <Placeable id={itemId} creations={creations} scale={2} />{(label === 'Little things' || qty > 1) && <small className="mx-1 font-bold">{label === 'Little things' && placeableName(itemId, creations)}{qty > 1 && ` ×${qty}`}</small>}
                </button>))}
              </div>
            </div>))}
          <div className="mb-5"><span className="label">Walls and floor</span>
            <div className="strip">{[[null, defaultThemeFor(me.shopType), 'like the shop'], ...Object.entries(THEMES).map(([k, t]) => [k, t, k])].map(([k, t, label]) => (
              <button key={label} type="button" className="swatch" aria-label={`Theme: ${label}`} aria-pressed={(shop.interiorTheme || null) === k} style={{ '--c': `linear-gradient(${t.wall} 50%, ${t.floorB} 50%)` }} onClick={() => save({ interiorTheme: k })}><i /></button>))}
            </div>
          </div>
          {placed.length > 0 && <button type="button" className="btn" onClick={() => { world.room.pick(null); room.clear(); }}>Put everything here back in the bag</button>}
        </>
      )}

      {tab === 'front' && (
        <>
          <label className="block mb-5"><span className="label">Sign</span><input className="field" value={shop.signText || ''} maxLength={16} onChange={(e) => save({ signText: e.target.value })} /></label>
          <label className="block mb-5"><span className="label">What visitors read at the counter</span><input className="field" value={shop.greeting || ''} maxLength={80} onChange={(e) => save({ greeting: e.target.value })} /></label>
          <Swatches label="Awning" colors={AWNING_COLORS} value={shop.awningColor} onPick={(c) => save({ awningColor: c })} />
          <Swatches label="Walls" colors={WALLS} value={shop.wallColor} onPick={(c) => save({ wallColor: c })} />
          <Swatches label="Roof and shutters" colors={ROOFS} value={shop.roofColor} onPick={(c) => save({ roofColor: c })} />
          <span className="label">In the window</span>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" className="btn" aria-pressed={!shop.facadeItem} onClick={() => save({ facadeItem: null })}>What I sell</button>
            {[...DECOR_ITEMS, ...inv.map((i) => i.itemId).filter((id) => !DECOR_ITEMS.includes(id) && (isFloorTile(id) || resolveItem(id)?.category === 'treasure'))].map((id) => <button key={id} type="button" className="tile" aria-pressed={shop.facadeItem === id} aria-label={placeableName(id, creations)} title={placeableName(id, creations)} onClick={() => save({ facadeItem: id })}><Placeable id={id} creations={creations} scale={2} /></button>)}
          </div>
        </>
      )}

      {tab === 'shelf' && shelf && (
        <>
          <ShelfGrid items={goods} empty="Nothing on the shelf yet." />
          <form onSubmit={addGoods} className="mt-5">
            <label className="label" htmlFor="goods">Add a {shelf.noun}</label>
            <div className="flex gap-2 mb-4"><input id="goods" className="field flex-1" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /><button className="btn btn-main" disabled={!name.trim()}>Add</button></div>
            <div className="flex flex-wrap gap-1.5"><button type="button" className="btn" aria-pressed={!color} onClick={() => setColor(null)}>Usual colour</button>{SHELF_COLORS.map((c) => <button key={c} type="button" className="swatch" aria-label={`Colour ${c}`} aria-pressed={color === c} style={{ '--c': c }} onClick={() => setColor(c)}><i /></button>)}</div>
          </form>
          {goods.length > 0 && <><span className="label mt-5">Take off the shelf</span><div className="flex flex-wrap gap-1.5">{goods.map(({ itemId }) => <button key={itemId} type="button" className="btn btn-small" onClick={async () => { await api.removeInventoryItem(me.id, itemId, true); toast(`${resolveItem(itemId)?.name} is gone.`); await reload(); }}>{resolveItem(itemId)?.name}</button>)}</div></>}
        </>
      )}

      {tab === 'tiles' && (
        <PixelEditor templates={templates} onSave={async (n, sprite) => { await api.addCreation(me.id, { name: n, sprite }); await reload(); toast('Saved to your bag. Lay it under Room.'); }} />
      )}
    </Side>
  );
}
