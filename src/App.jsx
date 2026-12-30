import { useCallback, useEffect, useRef, useState } from 'react';
import api from './data/api.js';
import Login from './screens/Login.jsx';
import AvatarCreator from './screens/AvatarCreator.jsx';
import Street from './screens/Street.jsx';
import Shop from './screens/Shop.jsx';
import Inbox from './screens/Inbox.jsx';
import Trades from './screens/Trades.jsx';
import Bag from './screens/Bag.jsx';
import News from './screens/News.jsx';
import TopBar from './components/TopBar.jsx';
import Side from './components/Side.jsx';
import DevSwitcher from './components/DevSwitcher.jsx';
import InstallPrompt from './components/InstallPrompt.jsx';
import { music } from './audio/soundtrack.js';
import { setCreationsRegistry } from './pixel/items.js';
import Parcel from './components/Parcel.jsx';

const PANELS = { bag: ['Your bag', Bag], notes: ['Notes', Inbox], trades: ['Trades', Trades], news: ['News', News] };

function MusicButton() {
  const [on, setOn] = useState(music.enabled);
  return <button type="button" className="btn" aria-pressed={on} onClick={() => setOn(music.toggle())}>Music</button>;
}

// One 3D view behind everything. `place` is where you are (null = the street, or whose shop), `panel` is what's open on top.
export default function App() {
  const canvas = useRef(null);
  const [world, setWorld] = useState(null);
  const [broken, setBroken] = useState(false);
  const [ready, setReady] = useState(false);
  const [player, setPlayer] = useState(null);
  const [place, setPlace] = useState(null);
  const [lastShop, setLastShop] = useState(null); // stand outside this one when you come out
  const [panel, setPanel] = useState(null);
  const [today, setToday] = useState(null); // parcels, taster, visitors, street project (see data/daily.js)
  const [parcel, setParcel] = useState(false);
  const [toast, setToast] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const refresh = useCallback(() => setRefreshKey((k) => k + 1), []);
  const timer = useRef(0);
  const note = useCallback((msg) => { setToast(msg); clearTimeout(timer.current); timer.current = setTimeout(() => setToast(''), 3000); }, []);

  const routeFor = useCallback((p) => {
    setPlayer(p); setPlace(null); setLastShop(null); setPanel(null); refresh();
  }, [refresh]);

  // The 3D code is a separate download, so the login shows up first. Signs need the font to be there.
  useEffect(() => {
    let alive = true, made = null;
    (async () => {
      try {
        const [{ createWorld }] = await Promise.all([import('./world/world.js'), document.fonts.load('16px "Jersey 15"').catch(() => {})]);
        if (!alive) return;
        made = createWorld(canvas.current);
        if (import.meta.env.DEV || localStorage.getItem('shophouse-row/debug')) window.__world = made;
        setWorld(made);
      } catch (e) { console.error(e); if (alive) setBroken(true); }
    })();
    return () => { alive = false; made?.stop(); };
  }, []);

  useEffect(() => {
    (async () => {
      await api.ensureSeeded().catch(() => {});
      const p = api.getSession();
      if (p) { setPlayer(p); api.getPlayer(p.id).then((fresh) => fresh && api.getSession() && setPlayer(fresh)).catch(() => {}); }
      setReady(true);
    })();
    const expired = () => { routeFor(null); note('Please log in again.'); };
    const failed = (e) => { e.preventDefault(); console.error(e.reason); note('That didn’t work. Check the internet and try again.'); };
    const gesture = () => music.resumeIfEnabled();
    window.addEventListener('shophouse:expired', expired); window.addEventListener('unhandledrejection', failed);
    window.addEventListener('pointerdown', gesture); window.addEventListener('keydown', gesture);
    return () => { window.removeEventListener('shophouse:expired', expired); window.removeEventListener('unhandledrejection', failed); window.removeEventListener('pointerdown', gesture); window.removeEventListener('keydown', gesture); };
  }, [note, routeFor]);

  // Home-made tiles, so they can be drawn wherever they turn up
  const id = player?.id;
  useEffect(() => { if (id) api.getCreations().then((all) => setCreationsRegistry(Object.fromEntries(all.map((c) => [c.id, c])))).catch(() => {}); }, [id, refreshKey]);

  const playing = !!player?.setupComplete, onboarding = player && !playing, shut = !!panel || !!onboarding || parcel;

  // Tell the camera which part of the screen the panels leave free
  useEffect(() => {
    if (!world) return undefined;
    const fit = () => {
      const w = window.innerWidth, h = window.innerHeight, phone = w < 700;
      if (!player) world.setCover({});
      else if (parcel) world.setCover({ top: 56, bottom: 30 });
      else if (shut) world.setCover(phone ? { top: 56, bottom: h * (panel === 'setup' ? 0.38 : 0.6) } : { top: 60, right: Math.min(w / 2, 600) + 14 });
      else world.setCover({ top: 56, bottom: phone ? 120 : 30 });
    };
    fit(); window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [world, player, shut, panel, parcel]);
  useEffect(() => { if (world && !playing) { world.setActive(false); world.street.set(null); world.show('intro'); } }, [world, playing]);
  useEffect(() => { if (world && playing && !place) world.setActive(!shut); }, [world, playing, place, shut]);

  // What's new today, on the street and in the top bar. Looked at again every minute.
  useEffect(() => {
    if (!playing) { setToday(null); return undefined; }
    let alive = true;
    const load = () => { if (!document.hidden) api.getToday(id).then((t) => alive && setToday(t)).catch(() => {}); };
    load(); const t = setInterval(load, 60000);
    return () => { alive = false; clearInterval(t); };
  }, [playing, id, refreshKey]);
  useEffect(() => { if (world && today) world.street.today(today); }, [world, today]);

  function enter(p) {
    if (!p.shopType) { note(`${p.name}’s shop is opening soon.`); return; }
    setPlace(p.id === player.id ? player : p); setPanel(null);
  }
  function leave() { setLastShop(place?.id || null); setPlace(null); setPanel(null); refresh(); }
  const closePanel = () => { setPanel(null); refresh(); };
  const toggle = (p) => { setPanel((old) => (old === p ? null : p)); refresh(); };
  const openParcel = () => { setPanel(null); setParcel(true); };
  const visitProject = (where) => { setPanel(null); setPlace(null); setLastShop(`#${where}`); world.street.go(where); refresh(); };
  const logOut = () => { api.logout(); routeFor(null); };
  const Open = PANELS[panel]?.[1];

  return (
    <>
      <canvas id="world" ref={canvas} aria-label="The street. Tap to walk." />
      {broken && <div className="veil"><p className="panel p-6 max-w-md">This device can’t show the 3D street. Try updating the browser, or use another one.</p></div>}
      {!ready && <p className="toast">Opening the street…</p>}

      {ready && !player && <Login onLoggedIn={routeFor} />}
      {onboarding && <Side title={`Welcome, ${player.name}!`}><AvatarCreator player={player} onDone={routeFor} /></Side>}

      {playing && <TopBar player={player} panel={panel} today={today} refreshKey={refreshKey} onPanel={toggle} onLogout={logOut} />}
      {playing && world && !place && (
        <Street key={player.id} world={world} me={player} startAt={lastShop} active={!shut} today={today} onParcel={openParcel} toast={note} onEnter={enter} onPanel={toggle} onEscape={closePanel} />
      )}
      {playing && world && place && (
        <Shop key={place.id} world={world} owner={place.id === player.id ? player : place} me={player} active={!shut} today={today} arranging={panel === 'setup'} refreshKey={refreshKey}
          onPanel={setPanel} onEscape={closePanel} onLeave={leave} onChanged={refresh} toast={note} />
      )}
      {playing && Open && <Side title={PANELS[panel][0]} onClose={closePanel}><Open player={player} today={today} onParcel={openParcel} onSee={visitProject} toast={note} onChanged={refresh} /></Side>}
      {playing && panel === 'look' && <Side title="Your look" onClose={closePanel}><div className="flex gap-2 mb-4 sm:hidden"><MusicButton /><button type="button" className="btn" onClick={logOut}>Log out</button></div><AvatarCreator player={player} editMode onDone={(p) => { setPlayer(p); closePanel(); }} /></Side>}

      {playing && parcel && <Parcel player={player} onClose={() => { setParcel(false); refresh(); }} />}

      {toast && <div className="toast" role="status">{toast}</div>}
      <InstallPrompt />
      {/* Dev-only "Play as…", left out of production builds */}
      {import.meta.env.DEV && <DevSwitcher session={player} onSwitch={async (id) => routeFor(await api.devSwitch(id))}
        onReset={async () => { api.resetStore(); await api.ensureSeeded(); api.logout(); routeFor(null); note('Data reset.'); }} />}
    </>
  );
}
