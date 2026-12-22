// The People tab (Gens; game.md § Side tabs): family, then the clan, then everyone else a card has cast. Each living
// person's opinion of you is a word, its number and a short diverging bar; the dead stay on the list, struck through,
// with how and when.

import { useMemo } from 'react';
import { peopleView, playerView, type PersonRow } from '../../../sim';
import { useGame } from '../GameStoreContext';
import { Eyebrow, Pip, ROW, SectionTitle, signed } from './parts';

export interface PeopleTabViewProps {
  people: readonly PersonRow[];
  /** The player's clan line ("Clan Omicron"), the clan group's heading; null falls back to "Clan". */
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

function Person({ p }: { p: PersonRow }) {
  if (!p.alive) {
    return (
      <li className={`${ROW} text-text-faint`}>
        <span>
          <Pip color={p.color} dim />
          <s className="text-text-muted">{p.npc.name}</s> <span className="text-xs">· {p.role}</span>
        </span>
        <span className="text-right text-xs">dead{p.death ? ` · ${p.death}` : ''}</span>
      </li>
    );
  }
  return (
    <li className={ROW}>
      <span>
        <Pip color={p.color} />
        {p.npc.name} <span className="text-xs text-text-muted">· {p.role}</span>
      </span>
      <span className="grid grid-cols-[auto_60px] items-center gap-2">
        <span className="text-xs">
          <span className="font-mono tabular-nums">{signed(p.opinion)}</span> {p.word}
        </span>
        <OpinionBar opinion={p.opinion} word={p.word} />
      </span>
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
