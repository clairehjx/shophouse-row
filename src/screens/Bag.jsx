import { useEffect, useState } from 'react';
import ItemSprite from '../components/ItemSprite.jsx';
import ConsumeAnimation from '../components/ConsumeAnimation.jsx';
import { resolveItem, edibleVerb } from '../pixel/items.js';
import api from '../data/api.js';
import Album from './Album.jsx';

// Your personal bag — items you own and can trade. Edible items (food & drink) can
// be consumed: click one and it's eaten/sipped (removed from your bag).
function Things({ player, onChanged }) {
  const [inv, setInv] = useState(null);
  const [eating, setEating] = useState(null); // { itemId, verb } while the animation plays
  const [confirmId, setConfirmId] = useState(null); // item awaiting "really remove?" confirm
  const [undo, setUndo] = useState(null); // { itemId, name } — recently removed, can undo

  async function load() { setInv(await api.getInventory(player.id)); }
  useEffect(() => { load(); }, [player.id]);

  async function consume(itemId) {
    const verb = edibleVerb(itemId);
    if (!verb) return;
    setEating({ itemId, verb }); // play the eat/sip animation
    await api.removeInventoryItem(player.id, itemId, false); // remove one
    await load();
    onChanged?.();
    setTimeout(() => setEating(null), 1150);
  }

  // Remove one of an item from your bag (a discard — not a gift; gifting lives in a
  // friend's shop). Reversible via the Undo bar for a few seconds.
  async function remove(itemId) {
    setConfirmId(null);
    await api.removeInventoryItem(player.id, itemId, false);
    await load();
    onChanged?.();
    setUndo({ itemId, name: resolveItem(itemId)?.name || 'item' });
    clearTimeout(remove._t);
    remove._t = setTimeout(() => setUndo(null), 6000);
  }

  async function undoRemove() {
    if (!undo) return;
    clearTimeout(remove._t);
    await api.addInventoryItem(player.id, undo.itemId, 1); // re-add the exact same id
    setUndo(null);
    await load();
    onChanged?.();
  }

  return (
    <div>
      <div>
        <div className="">
          {!inv ? (
            <p className="pixel-text text-inksoft text-sm">Opening your bag…</p>
          ) : inv.length === 0 ? (
            <p className="text-inksoft text-sm">Your bag is empty.</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {inv.map(({ itemId, qty }) => {
                const verb = edibleVerb(itemId);
                return (
                  <div key={itemId} className="flex flex-col items-center bg-cream nib p-2">
                    <ItemSprite id={itemId} scale={3} />
                    <span className="text-[13px] text-inksoft mt-1 text-center leading-tight">{resolveItem(itemId)?.name}</span>
                    <span className="pixel-text text-[13px] text-ink">×{qty}</span>
                    <div className="flex gap-1 mt-1">
                      {verb && (
                        <button onClick={() => consume(itemId)}
                          className="text-[13px] nib px-3 min-h-[44px] font-bold bg-teal text-white">
                          {verb === 'Sipped' ? 'Sip' : 'Eat'}
                        </button>
                      )}
                      {confirmId === itemId ? (
                        <>
                          <button onClick={() => remove(itemId)}
                            className="text-[13px] nib px-3 min-h-[44px] font-bold bg-rose text-white">Remove</button>
                          <button onClick={() => setConfirmId(null)}
                            className="text-[13px] nib px-3 min-h-[44px] font-bold bg-cream text-inksoft">No</button>
                        </>
                      ) : (
                        <button onClick={() => setConfirmId(itemId)} title="Remove from bag"
                          className="text-[13px] nib px-3 min-h-[44px] font-bold bg-field text-inksoft hover:bg-parch">Remove</button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <p className="text-sm text-inksoft mt-4">Tap <strong>Eat</strong>/<strong>Sip</strong> to enjoy food & drinks. Visit a friend's shop to trade.</p>
        </div>
      </div>
      {undo && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 panel px-4 py-2 text-sm text-ink flex items-center gap-3">
          <span>Removed {undo.name}.</span>
          <button onClick={undoRemove} className="btn btn-main text-sm">Undo</button>
        </div>
      )}
      {eating && <ConsumeAnimation avatar={player.avatar} itemId={eating.itemId} verb={eating.verb} />}
    </div>
  );
}

export default function Bag({ today, onParcel, ...rest }) {
  const [tab, setTab] = useState('things');
  return (
    <div>
      {today?.parcels > 0 && <div className="card mb-4 flex flex-wrap items-center gap-3"><b className="mr-auto">{today.parcels === 1 ? 'A parcel is waiting' : `${today.parcels} parcels are waiting`} at your door.</b><button type="button" className="btn btn-main" onClick={onParcel}>Open</button></div>}
      <div className="flex gap-1.5 mb-5">{[['things', 'Things'], ['album', 'Album']].map(([id, label]) => <button key={id} type="button" className="btn" aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>)}</div>
      {tab === 'things' ? <Things {...rest} /> : <Album {...rest} />}
    </div>
  );
}
