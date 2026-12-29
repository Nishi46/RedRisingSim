// The People tab (Gens; game.md § Side tabs): family, then the clan, then everyone else a card has cast. Each living
// person's opinion of you is a word, its number and a short diverging bar; the dead stay on the list, struck through,
// with how and when. Under a person, what they remember you did (game.md § NPC memory addendum): the newest memory as a
// sentence, the older ones behind a disclosure; the dead keep theirs in the past tense, not struck through.

import { useId, useMemo, useState } from 'react';
import { peopleView, playerView, type PersonMemory, type PersonRow } from '../../../sim';
import { useGame } from '../GameStoreContext';
import { Eyebrow, Pip, ROW, SectionTitle, signed } from './parts';

export interface PeopleTabViewProps {
  people: readonly PersonRow[];
  /** The player's clan line ("Clan Omicron"), the clan group's heading; null falls back to "Clan". A Gold has no such group. */
  clan: string | null;
}

/** −100..100 on a bar centred at 0: --war to the left, --ally to the right (tokens.md § Relation arcs). */
function OpinionBar({ opinion, word }: { opinion: number; word: string }) {
  const half = Math.min(100, Math.abs(opinion)) / 2;
  return (
    <span role="img" aria-label={word} className="relative block h-1 bg-glass-raised">
      <span aria-hidden="true" className="absolute -top-0.5 left-1/2 h-2 w-px bg-neutral" />
      <i
        className={`absolute top-0 h-full ${opinion < 0 ? 'bg-war' : 'bg-ally'}`}
        style={{ left: `${String(opinion < 0 ? 50 - half : 50)}%`, width: `${String(half)}%` }}
      />
    </span>
  );
}

function MemoryText({ m }: { m: PersonMemory }) {
  return (
    <>
      {m.note} · <span className="whitespace-nowrap">{m.season}</span>
    </>
  );
}

/** The newest memory as "Remembers you … · Season", and "and N more" opening the older ones, newest first. */
function Memories({ name, memories, dead }: { name: string; memories: readonly PersonMemory[]; dead: boolean }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const [newest, ...older] = memories;
  if (!newest) return null;
  return (
    <div className={`col-span-2 -mt-1 ml-[17px] text-xs font-normal ${dead ? 'text-text-faint' : 'text-text-muted'}`}>
      {dead ? 'Remembered' : 'Remembers'} <MemoryText m={newest} />
      {older.length > 0 && (
        <>
          <div>
            <button
              type="button"
              className="game-memory-more"
              aria-expanded={open}
              aria-controls={id}
              aria-label={`and ${String(older.length)} more memories of ${name}`}
              onClick={() => {
                setOpen((o) => !o);
              }}
            >
              and {older.length} more
              <span aria-hidden="true" className="ml-1">
                {open ? '▴' : '▾'}
              </span>
            </button>
          </div>
          {open && (
            <ul id={id} aria-label={`Older memories of ${name}`} className="m-0 list-none p-0">
              {older.map((m, i) => (
                <li key={i} className="mt-1">
                  <MemoryText m={m} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

/** A long name breaks before it pushes the numbers out of the row. */
const NAME = 'min-w-36 [overflow-wrap:anywhere]';

function Person({ p }: { p: PersonRow }) {
  if (!p.alive) {
    return (
      <li className={`${ROW} text-text-faint`}>
        <span className={NAME}>
          <Pip color={p.color} dim />
          <s className="text-text-muted">{p.npc.name}</s> <span className="text-xs">· {p.role}</span>
        </span>
        <span className="text-right text-xs">dead{p.death ? ` · ${p.death}` : ''}</span>
        <Memories name={p.npc.name} memories={p.memories} dead />
      </li>
    );
  }
  return (
    <li className={ROW}>
      <span className={NAME}>
        <Pip color={p.color} />
        {p.npc.name} <span className="text-xs text-text-muted">· {p.role}</span>
      </span>
      <span className="grid grid-cols-[auto_60px] items-center gap-2">
        <span className="text-xs">
          <span className="font-mono tabular-nums">{signed(p.opinion)}</span> {p.word}
        </span>
        <OpinionBar opinion={p.opinion} word={p.word} />
      </span>
      <Memories name={p.npc.name} memories={p.memories} dead={false} />
    </li>
  );
}

const GROUPS = ['family', 'clan', 'others'] as const;

export function PeopleTabView({ people, clan }: PeopleTabViewProps) {
  const title: Record<(typeof GROUPS)[number], string> = { family: 'Family', clan: clan ?? 'Clan', others: 'Others' };
  return (
    <div>
      <Eyebrow>Gens</Eyebrow>
      {people.length === 0 ? (
        <p className="empty">You don't know anyone yet.</p>
      ) : (
        GROUPS.map((g, i) => {
          const rows = people.filter((p) => p.group === g);
          if (rows.length === 0) return null;
          const first = GROUPS.slice(0, i).every((before) => !people.some((p) => p.group === before));
          return (
            <section key={g} aria-label={title[g]}>
              <SectionTitle first={first}>{title[g]}</SectionTitle>
              <ul className="m-0 list-none p-0">
                {rows.map((p) => (
                  <Person key={p.npc.id} p={p} />
                ))}
              </ul>
            </section>
          );
        })
      )}
    </div>
  );
}

export function PeopleTab() {
  const game = useGame((s) => s.game);
  const view = useMemo(() => (game ? { people: peopleView(game), clan: playerView(game).affiliation } : null), [game]);
  if (!view) return null;
  return <PeopleTabView people={view.people} clan={view.clan} />;
}
