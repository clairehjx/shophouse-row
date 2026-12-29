import { useEffect, useState } from 'react';
import Avatar from '../components/Avatar.jsx';
import api from '../data/api.js';
import {
  SKIN_TONES, HAIR_COLORS, HAIR_STYLES, OUTFITS, ACCESSORIES,
  OUTFIT_COLORS, ACCESSORY_COLORS, DEFAULT_AVATAR, randomAvatar,
} from '../pixel/avatar.js';
import { SHOP_TYPES } from '../pixel/shophouse.js';

const ACCESSORY_LABELS = { none: 'None', bow: 'Bow', hat: 'Hat' };
const HAIR_LABELS = {
  short: 'Short', bob: 'Bob', long: 'Long', ponytail: 'Ponytail',
  twintails: 'Twin tails', bun: 'Bun', curly: 'Curly', buzz: 'Buzz',
};

function Section({ title, children }) {
  return (
    <div className="mb-4">
      <h3 className="label">{title}</h3>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function Swatch({ color, active, onClick }) {
  return (
    <button
      onClick={onClick}
      className="swatch"
      style={{ '--c': color }}
      aria-pressed={active}
    ><i /></button>
  );
}

function Chip({ active, onClick, children }) {
  return (
    <button
      onClick={onClick}
      className="btn"
      aria-pressed={active}
    >
      {children}
    </button>
  );
}

export default function AvatarCreator({ player, onDone, editMode = false }) {
  const [a, setA] = useState({ ...DEFAULT_AVATAR, ...(player.avatar || {}) });
  const [shopType, setShopType] = useState(player.shopType || SHOP_TYPES[0].key);
  const [taken, setTaken] = useState(new Set());
  const [busy, setBusy] = useState(false);

  // Shop types are unique per house: gather the ones other players have claimed.
  useEffect(() => {
    if (editMode) return;
    api.listPlayers().then((ps) => {
      const t = new Set(ps.filter((p) => p.id !== player.id && p.shopType).map((p) => p.shopType));
      setTaken(t);
      if (!player.shopType) {
        const first = SHOP_TYPES.find((s) => !t.has(s.key));
        if (first) setShopType(first.key);
      }
    });
  }, [editMode, player.id, player.shopType]);

  const set = (patch) => setA((prev) => ({ ...prev, ...patch }));
  const chosenShop = SHOP_TYPES.find((s) => s.key === shopType);

  async function save() {
    setBusy(true);
    const updated = editMode
      ? await api.saveAvatar(player.id, a)
      : await api.completeSetup(player.id, { avatar: a, shopType });
    setBusy(false);
    onDone(updated);
  }

  return (
    <div>
      <div>
        {!editMode && <p className="mb-4">Pick your shop and build your character.</p>}

        <div className="grid gap-5">
          {/* Live preview */}
          <div className="card flex flex-wrap items-center gap-5">
            <div className="bg-skyhi nib p-4 ">
              <Avatar data={a} scale={7} className="bob" />
            </div>
            {!editMode && (
              <div className="">
                                <div className="pixel-text text-sm text-ink mt-1">{chosenShop?.name}</div>
                <div className="text-sm text-inksoft">{chosenShop?.sells}</div>
              </div>
            )}
            <div className="flex gap-2 mt-4">
              <button onClick={() => setA(randomAvatar((Date.now() % 1000) / 1000))} className="btn text-sm">
                Surprise me
              </button>
              <button onClick={save} disabled={busy} className="btn btn-main text-sm">
                {busy ? '…' : 'Looks good!'}
              </button>
            </div>
          </div>

          {/* Pickers */}
          <div>
            {!editMode && (
              <Section title="Shop (only one of each)">
                {SHOP_TYPES.map((s) => {
                  const isTaken = taken.has(s.key);
                  return (
                    <button
                      key={s.key}
                      onClick={() => !isTaken && setShopType(s.key)}
                      disabled={isTaken}
                      title={isTaken ? `${s.name} — already taken` : `${s.name} — ${s.sells}`}
                      className="btn btn-small" aria-pressed={shopType === s.key}
                    >
                      {s.name}
                    </button>
                  );
                })}
              </Section>
            )}

            <Section title="Skin">
              {SKIN_TONES.map((c, i) => (
                <Swatch key={i} color={c} active={a.skin === i} onClick={() => set({ skin: i })} />
              ))}
            </Section>

            <Section title="Hair style">
              {HAIR_STYLES.map((h, i) => (
                <Chip key={h} active={a.hairStyle === i} onClick={() => set({ hairStyle: i })}>
                  {HAIR_LABELS[h]}
                </Chip>
              ))}
            </Section>

            <Section title="Hair colour">
              {HAIR_COLORS.map((c, i) => (
                <Swatch key={i} color={c} active={a.hairColor === i} onClick={() => set({ hairColor: i })} />
              ))}
            </Section>

            <Section title="Outfit">
              {OUTFITS.map((o, i) => (
                <Chip key={o.key} active={a.outfit === i} onClick={() => set({ outfit: i })}>
                  {o.name}
                </Chip>
              ))}
            </Section>

            <Section title="Outfit colour">
              {OUTFIT_COLORS.map((c, i) => (
                <Swatch key={i} color={c} active={a.outfitColor === i} onClick={() => set({ outfitColor: i })} />
              ))}
            </Section>

            <Section title="Accessory">
              {ACCESSORIES.map((ac, i) => (
                <Chip key={ac} active={a.accessory === i} onClick={() => set({ accessory: i })}>
                  {ACCESSORY_LABELS[ac]}
                </Chip>
              ))}
            </Section>

            {a.accessory !== 0 && (
              <Section title="Accessory colour">
                {ACCESSORY_COLORS.map((c, i) => (
                  <Swatch key={i} color={c} active={a.accessoryColor === i} onClick={() => set({ accessoryColor: i })} />
                ))}
              </Section>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
