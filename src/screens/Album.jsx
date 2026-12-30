import { useEffect, useState } from 'react';
import ItemSprite from '../components/ItemSprite.jsx';
import api from '../data/api.js';
import { ALBUM } from '../data/daily.js';
import { SHELF, resolveItem } from '../pixel/items.js';
import { SHOP_TYPE_MAP } from '../pixel/shophouse.js';

// Everything you've ever held. A page fills in as things reach your bag, and stays filled when you give them away.
export default function Album({ player }) {
  const [have, setHave] = useState(null);
  useEffect(() => { let alive = true; api.getAlbum(player.id).then((a) => alive && setHave(new Set(a))); return () => { alive = false; }; }, [player.id]);
  if (!have) return null;
  return (
    <div className="grid gap-6">
      <p>Things find their way here from parcels, tasters, trades and gifts. Giving one away doesn’t empty its place.</p>
      {ALBUM.map((page) => {
        const n = page.items.filter((k) => have.has(k)).length;
        return (
          <section key={page.id}>
            <div className="flex items-baseline gap-3 mb-2"><h3 className="label !mb-0">{page.name}</h3><small>{n === page.items.length ? 'All found!' : `${n} of ${page.items.length}`}</small></div>
            <div className="flex flex-wrap gap-1.5">
              {page.items.map((key) => {
                const shop = key.startsWith('shop:') && SHELF[key.slice(5)], got = have.has(key);
                const name = shop ? `From the ${SHOP_TYPE_MAP[shop.shopType].name}` : resolveItem(key).name;
                return <span key={key} role="img" className={`stamp${got ? '' : ' missing'}`} title={got || shop ? name : 'Not found yet'} aria-label={got ? name : `${shop ? name : 'Something'}, not found yet`}><ItemSprite id={shop ? `${key.slice(5)}:` : key} scale={key === 'rug' || resolveItem(key)?.category === 'furniture' ? 1.75 : 3} /></span>;
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
