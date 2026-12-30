import { useEffect, useRef, useState } from 'react';
import Avatar from '../components/Avatar.jsx';
import ItemSprite from '../components/ItemSprite.jsx';
import api from '../data/api.js';
import { timeAgo } from '../util.js';

// Notes grouped by friend, shown as a conversation. Pick a friend to see the full
// back-and-forth history and reply at the bottom.
function Letters({ player, toast, onChanged }) {
  const [threads, setThreads] = useState([]);
  const [people, setPeople] = useState({});
  const [openWith, setOpenWith] = useState(null);
  const [text, setText] = useState('');
  const endRef = useRef(null);

  async function load() {
    const [ts, players] = await Promise.all([api.listThreads(player.id), api.listPlayers()]);
    setThreads(ts);
    setPeople(Object.fromEntries(players.map((p) => [p.id, p])));
    return ts;
  }
  useEffect(() => { load(); }, [player.id]);

  async function openThread(withId) {
    setOpenWith(withId);
    const changed = await api.markThreadRead(player.id, withId);
    await load();
    if (changed) onChanged?.();
    setTimeout(() => endRef.current?.scrollIntoView({ block: 'end' }), 50);
  }

  async function send(quick) {
    const body = (typeof quick === 'string' ? quick : text).trim();
    if (!body || !openWith) return;
    await api.sendMessage(player.id, openWith, body);
    setText('');
    await load();
    onChanged?.();
    setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }), 50);
  }

  async function unsend(id) {
    const r = await api.deleteMessage(player.id, id);
    if (!r?.ok) { toast?.('Could not unsend that.'); return; }
    await load();
    onChanged?.();
  }

  const current = threads.find((t) => t.withId === openWith);
  const friend = openWith ? people[openWith] : null;

  return (
    <div>
      <div>
        {openWith && (
          <div className="flex items-center gap-3 mb-4">
            <button onClick={() => setOpenWith(null)} className="btn btn-small">All notes</button>
            {friend && <span className="bg-skyhi nib p-1"><Avatar data={friend.avatar} scale={1} /></span>}
            {friend && <span className="label !mb-0">{friend.name}</span>}
          </div>
        )}

        {/* Conversation list */}
        {!openWith && (
          threads.length === 0 ? (
            <div className="card text-inksoft">No notes yet. Visit a friend's shop to leave one!</div>
          ) : (
            <div className="space-y-2">
              {threads.map((t) => {
                const who = people[t.withId];
                const last = t.messages[t.messages.length - 1];
                return (
                  <button key={t.withId} onClick={() => openThread(t.withId)}
                    className="w-full card flex items-center gap-3 text-left hover:bg-butter">
                    <div className="bg-skyhi nib  p-1 shrink-0">
                      <Avatar data={who?.avatar} scale={2} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="pixel-text text-sm text-ink">{who?.name || t.withId}</span>
                        <span className="text-[13px] text-inksoft ml-auto">{timeAgo(t.lastAt)}</span>
                      </div>
                      <p className="text-sm text-inksoft truncate">
                        {last.mine ? 'You: ' : ''}{last.body}
                      </p>
                    </div>
                    {t.unread > 0 && (
                      <span className="bg-rose text-white text-[13px] font-bold nib min-w-[18px] h-[18px] px-1 flex items-center justify-center shrink-0">
                        {t.unread}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )
        )}

        {/* Conversation thread */}
        {openWith && current && (
          <div className="">
            <div className="space-y-2 ">
              {current.messages.map((m) => (
                <div key={m.id} className={`flex ${m.mine ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[78%] nib px-3 py-2 text-sm ${m.mine ? 'bg-teal text-white' : 'bg-cream text-ink'}`}>
                    <p className="break-words">{m.body}</p>
                    <div className={`text-[13px] mt-0.5 flex items-center gap-2 ${m.mine ? 'text-white/80 justify-end' : 'text-inksoft'}`}>
                      <span>{timeAgo(m.createdAt)}</span>
                      {m.mine && <button onClick={() => unsend(m.id)} className="underline hover:no-underline">Unsend</button>}
                    </div>
                  </div>
                </div>
              ))}
              <div ref={endRef} />
            </div>
            {!current.messages.at(-1).mine && current.messages.at(-1).body.startsWith('🎁') && <button type="button" className="btn btn-main mt-3" onClick={() => send('Thank you for the gift! 💛')}>Say thank you</button>}
            <div className="flex gap-2 mt-3 sticky bottom-0 bg-paper py-2">
              <input
                value={text} maxLength={100}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') send(); }}
                placeholder={`Write ${friend?.name || 'them'} a note…`}
                className="field flex-1"
              />
              <button onClick={() => send()} className="btn btn-main text-sm">Send</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// Friends who came by since you last looked, then everybody before that. Only you see your book.
function Visitors({ player, onChanged }) {
  const [book, setBook] = useState(null), [people, setPeople] = useState({});
  useEffect(() => {
    let alive = true;
    (async () => {
      const [visits, players] = await Promise.all([api.listVisits(player.id), api.listPlayers()]); if (!alive) return;
      setPeople(Object.fromEntries(players.map((p) => [p.id, p]))); setBook(visits);
      if (visits.some((v) => v.fresh)) { await api.markVisitsRead(player.id); onChanged?.(); }
    })();
    return () => { alive = false; };
  }, [player.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!book) return null;
  if (!book.length) return <p className="card">Friends who drop in are written down here, with a stamp if they leave one.</p>;
  const fresh = new Set(book.filter((v) => v.fresh).map((v) => v.from)).size;
  return (
    <div className="grid gap-2">
      {fresh > 0 && <p className="heading mb-1">{fresh === 1 ? 'A friend' : `${fresh} friends`} dropped by since you last looked</p>}
      {book.map((v) => (
        <div key={v.from + v.at} className="card flex items-center gap-3">
          <Avatar data={people[v.from]?.avatar} scale={1.5} />
          <div className="mr-auto"><b>{people[v.from]?.name || 'Somebody'}</b><small className="block">{timeAgo(v.at)}</small></div>
          {v.stamp && <ItemSprite id={v.stamp} scale={3} />}
        </div>
      ))}
    </div>
  );
}

export default function Inbox({ today, ...rest }) {
  const [tab, setTab] = useState(today?.visitors > 0 ? 'visitors' : 'notes');
  return (
    <div>
      <div className="flex gap-1.5 mb-5">{[['notes', 'Notes'], ['visitors', 'Visitor book']].map(([id, label]) => <button key={id} type="button" className="btn" aria-pressed={tab === id} onClick={() => setTab(id)}>{label}{id === 'visitors' && today?.visitors > 0 && <span className="badge">{today.visitors}</span>}</button>)}</div>
      {tab === 'notes' ? <Letters {...rest} /> : <Visitors {...rest} />}
    </div>
  );
}
