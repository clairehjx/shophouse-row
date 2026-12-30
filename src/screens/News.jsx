import { useEffect, useState } from 'react';
import api from '../data/api.js';
import { timeAgo } from '../util.js';
import Project from './Project.jsx';
import { PROJECTS } from '../data/daily.js';

// What happened on the street, in words
const STAGE = ['', 'has begun', 'is coming along', 'is finished'];
function tell(kind, name) {
  if (kind.startsWith('street:')) { const [, id, n] = kind.split(':'); return `${PROJECTS.find((p) => p.id === id)?.name} ${id === 'fountain' ? STAGE[n] : STAGE[n].replace('has', 'have').replace('is ', 'are ')}!`; }
  return { paint: `${name} repainted the shop.`, sign: `${name} put up a new sign.`, room: `${name} moved things around inside.`, tile: `${name} made a new floor tile.` }[kind];
}

// News — admin (Claire H.) broadcasts a message to everyone; all players read it
// here. Opening the tab marks everything read (clears the badge).
function Board({ player, toast, onChanged }) {
  const [items, setItems] = useState([]);
  const [people, setPeople] = useState({});
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    const [list, players, little] = await Promise.all([api.listAnnouncements(), api.listPlayers(), api.listHappenings()]);
    setItems([...list, ...little.map((h) => ({ ...h, id: `${h.by}${h.kind}${h.at}`, createdAt: h.at }))].sort((a, b) => b.createdAt - a.createdAt));
    setPeople(Object.fromEntries(players.map((p) => [p.id, p])));
  }

  useEffect(() => {
    (async () => {
      await load();
      await api.markNewsRead(player.id);
      onChanged?.(); // clear the unread badge in the top bar
    })();
  }, [player.id]);

  async function post() {
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true);
    const r = await api.postAnnouncement(player.id, body);
    setBusy(false);
    if (!r?.ok) { toast?.(r?.error || 'Could not post.'); return; }
    setText('');
    await load();
    await api.markNewsRead(player.id);
    onChanged?.();
    toast?.('Posted to everyone!');
  }

  return (
    <div>
      <div>
        {/* Admin-only compose box */}
        {player.isAdmin && (
          <div className="card mb-5">
            <div className="pixel-text text-sm text-ink mb-2">Post to everyone</div>
            <textarea
              value={text} maxLength={280} rows={3}
              onChange={(e) => setText(e.target.value)}
              placeholder="Write an announcement for the whole row…"
              className="field resize-none"
            />
            <div className="flex items-center justify-between mt-2">
              <span className="text-[13px] text-inksoft">{text.length}/280</span>
              <button onClick={post} disabled={busy || !text.trim()}
                className="btn btn-main text-sm disabled:opacity-50">Post to everyone</button>
            </div>
          </div>
        )}

        {/* Feed */}
        {items.length === 0 ? (
          <div className="card text-inksoft">Nothing has happened yet.</div>
        ) : (
          <div className="space-y-2">
            {items.map((a) => (a.kind ? (
              <p key={a.id} className="flex gap-3 px-3 py-1 text-sm"><span className="mr-auto">{tell(a.kind, people[a.by]?.name || 'Somebody')}</span><small className="shrink-0">{timeAgo(a.createdAt)}</small></p>
            ) : (
              <div key={a.id} className="card">
                <div className="flex items-center gap-2 mb-1">
                  <span className="pixel-text text-sm text-ink">{people[a.by]?.name || 'Claire H.'}</span>
                  <span className="text-[13px] text-inksoft ml-auto">{timeAgo(a.createdAt)}</span>
                </div>
                <p className="text-sm text-ink whitespace-pre-wrap break-words">{a.body}</p>
              </div>
            )))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function News({ onSee, ...rest }) {
  const [tab, setTab] = useState('news');
  return (
    <div>
      <div className="flex gap-1.5 mb-5">{[['news', 'News'], ['project', 'Street project']].map(([id, label]) => <button key={id} type="button" className="btn" aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>)}</div>
      {tab === 'news' ? <Board {...rest} /> : <Project {...rest} onSee={onSee} />}
    </div>
  );
}
