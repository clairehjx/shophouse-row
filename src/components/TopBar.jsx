import { useEffect, useState } from 'react';
import Avatar from './Avatar.jsx';
import api from '../data/api.js';
import { SHOP_TYPE_MAP } from '../pixel/shophouse.js';
import { music } from '../audio/soundtrack.js';

const TABS = [['bag', 'Bag', null, 'parcels'], ['notes', 'Notes', 'unread', 'visitors'], ['trades', 'Trades', 'pendingTrades'], ['news', 'News', 'news']];

// Who you are, and the panels, with a count of what's new. On a phone, Music and Log out are under You (App.jsx). It checks again every half minute.
export default function TopBar({ player, panel, onPanel, onLogout, refreshKey, today }) {
  const [counts, setCounts] = useState({});
  const [musicOn, setMusicOn] = useState(music.enabled);

  useEffect(() => {
    let alive = true;
    const load = () => { if (!document.hidden) api.getCounts(player.id).then((c) => alive && setCounts(c)).catch(() => {}); };
    load();
    const t = setInterval(load, 30000);
    return () => { alive = false; clearInterval(t); };
  }, [player.id, refreshKey, panel]);

  return (
    <header className="top">
      <button type="button" className="who" onClick={() => onPanel('look')} title="You" aria-label="You">
        <Avatar data={player.avatar} scale={1.25} />
        <b className="leading-tight">{player.name}<small className="block font-medium text-inksoft">{SHOP_TYPE_MAP[player.shopType]?.name}</small></b>
      </button>
      {TABS.map(([id, label, count, daily]) => { const n = (counts[count] || 0) + (today?.[daily] || 0); return (
        <button key={id} type="button" className="btn" aria-pressed={panel === id} onClick={() => onPanel(id)}>
          {label}{n > 0 && <span className="badge">{n}</span>}
        </button>
      ); })}
      <button type="button" className="btn hidden sm:block" aria-pressed={musicOn} onClick={() => setMusicOn(music.toggle())}>Music</button>
      <button type="button" className="btn hidden sm:block" onClick={onLogout}>Log out</button>
    </header>
  );
}
