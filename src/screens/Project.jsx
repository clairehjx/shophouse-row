import { useEffect, useState } from 'react';
import Placeable from '../components/Placeable.jsx';
import api from '../data/api.js';
import { streetProgress, GIFTS_A_DAY } from '../data/daily.js';
import { placeableName, resolveItem, isFloorTile } from '../pixel/items.js';
import { sfx } from '../audio/soundtrack.js';

// Something the whole row builds together. No deadline, and nobody sees who gave how much.
export default function Project({ player, toast, onChanged, onSee }) {
  const [street, setStreet] = useState(null), [inv, setInv] = useState([]), [busy, setBusy] = useState(false);
  const load = () => Promise.all([api.getStreet(player.id), api.getInventory(player.id)]).then(([s, i]) => { setStreet(s); setInv(i); });
  useEffect(() => { load(); }, [player.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!street) return null;
  const { projects, current } = streetProgress(street.total), gifts = inv.filter((i) => resolveItem(i.itemId) || isFloorTile(i.itemId));

  async function give(itemId) {
    if (busy) return; setBusy(true);
    try {
      const r = await api.giveToStreet(player.id, itemId); sfx(r.grew ? 'grow' : r.ok ? 'pop' : null);
      toast(!r.ok ? r.error : r.grew ? 'The street just changed. Go and look!' : 'Thank you! That helps.'); await load(); onChanged();
    } finally { setBusy(false); }
  }
  return (
    <div className="grid gap-5">
      {projects.map((p) => (
        <section key={p.id} className="card">
          <div className="flex items-center gap-3"><h3 className="label !mb-0 mr-auto">{p.name}</h3>{p.stage > 0 && <button type="button" className="btn" onClick={() => onSee(p.id)}>Go and see</button>}</div>
          {p === current ? <><div className="bar my-2" role="img" aria-label={`${p.given} of ${p.goal} gifts`}><i style={{ width: `${p.given / p.goal * 100}%` }} /></div><p>{p.next - p.given === 1 ? 'One more gift' : `${p.next - p.given} more gifts`} until {p.stage === 0 ? 'it starts to show' : p.stage === 1 ? 'the next part' : 'it’s finished'}.</p></>
            : <p>{p.given >= p.goal ? 'Finished, and here to stay.' : 'Comes after that.'}</p>}
        </section>
      ))}
      {current && (
        <section>
          <h3 className="label">Give something from your bag</h3>
          <p className="mb-3">{street.left ? `It becomes part of the street, so you won’t get it back. ${street.left === GIFTS_A_DAY ? 'Up to three a day.' : `${street.left} more today.`}` : 'You’ve given plenty today. Thank you!'}</p>
          {street.left > 0 && <div className="flex flex-wrap gap-1.5">{gifts.map(({ itemId, qty }) => (
            <button key={itemId} type="button" className="tile" disabled={busy} onClick={() => give(itemId)} aria-label={`Give ${placeableName(itemId)}`}><Placeable id={itemId} scale={2} /><small className="mx-1 font-bold">{placeableName(itemId)}{qty > 1 && ` ×${qty}`}</small></button>))}</div>}
        </section>
      )}
      {street.helpers.length > 0 && <p><b>Built by</b> {street.helpers.join(', ')}</p>}
    </div>
  );
}
