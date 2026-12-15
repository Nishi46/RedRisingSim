// Runs the living world from a seed and prints its chronicle (ARCHITECTURE.md §13).
//   npm run simulate -- --seed 42 --turns 200
//   npm run simulate -- --seed 42 --turns 200 --why we_00123   (cause tree for one event)
//   npm run simulate -- --seed 42 --turns 200 --summary        (end state only)

import { parseArgs } from 'node:util';
import { canonContent } from '../src/content';
import {
  causeTree,
  militaryOf,
  newGame,
  runWorld,
  seasonLabel,
  type CauseTree,
  type EventId,
  type GameState,
} from '../src/sim';

const { values } = parseArgs({
  options: {
    seed: { type: 'string', default: '42' },
    turns: { type: 'string', default: '200' },
    why: { type: 'string' },
    summary: { type: 'boolean', default: false },
  },
});

const seed = Number(values.seed);
const turns = Number(values.turns);
if (!Number.isInteger(seed) || !Number.isInteger(turns) || turns < 0) {
  console.error('--seed and --turns must be whole numbers');
  process.exit(1);
}

const end = runWorld(newGame({ seed, content: canonContent }), turns);

if (values.why) {
  const tree = causeTree(end, values.why as EventId);
  if (!tree) {
    console.error(`No event ${values.why} in seed ${String(seed)} after ${String(turns)} turns.`);
    process.exit(1);
  }
  printTree(tree, 0);
} else {
  if (!values.summary) {
    for (const e of end.chronicle) console.log(`${e.id}  ${seasonLabel(e.turn, end.startYear).padEnd(11)} ${e.text}`);
  }
  printSummary(end);
}

/** Prints the cause tree once per event: a cause shared by several branches is expanded the first time only. */
function printTree(node: CauseTree, depth: number, shown = new Set<EventId>()): void {
  const prefix = depth === 0 ? '' : `${'   '.repeat(depth - 1)}← `;
  const e = node.event;
  const seen = shown.has(e.id);
  const more = seen && node.causes.length > 0 ? '  (causes above)' : '';
  console.log(`${prefix}${e.id}  ${seasonLabel(e.turn, end.startYear).padEnd(11)} ${e.text}${more}`);
  if (seen) return;
  shown.add(e.id);
  for (const child of node.causes) printTree(child, depth + 1, shown);
}

function printSummary(s: GameState): void {
  const count = (type: string) => s.chronicle.filter((e) => e.type === type).length;
  console.log(`\n== Seed ${String(s.seed)}, ${String(s.turn)} seasons, ${String(s.chronicle.length)} events`);
  console.log(
    `revolts ${String(count('revolt'))} · riots ${String(count('riot'))} · wars ${String(count('war_declared'))} · ` +
      `battles ${String(count('battle'))} · captures ${String(count('control_change'))} · ` +
      `house falls ${String(count('house_fall'))} · deaths ${String(count('npc_death'))} · ` +
      `lie revealed ${s.world.lieRevealed ? 'yes' : 'no'}`,
  );
  console.log(`quota ${s.world.quota.toFixed(0)} · last shipped ${s.world.ledger.shipped.toFixed(0)}`);
  for (const f of Object.values(s.world.factions).sort((a, b) => (a.id < b.id ? -1 : 1))) {
    const held = Object.values(s.world.locations).filter((l) => l.controller === f.id).length;
    console.log(
      `  ${f.name.padEnd(22)} ${f.alive ? 'alive' : 'FALLEN'}  power ${f.power.toFixed(0).padStart(3)}  ` +
        `wealth ${f.wealth.toFixed(0).padStart(5)}  military ${militaryOf(s.world, f.id).toFixed(0).padStart(4)}  ` +
        `holds ${String(held)}  ${f.temperament}`,
    );
  }
  for (const l of Object.values(s.world.locations).sort((a, b) => (a.id < b.id ? -1 : 1))) {
    console.log(
      `  ${l.name.padEnd(22)} ${l.controller.padEnd(14)} unrest ${l.unrest.toFixed(0).padStart(3)}  ` +
        `oppression ${l.oppression.toFixed(0).padStart(3)}  resentment ${l.resentment.toFixed(0).padStart(3)}  ` +
        `garrison ${l.garrison.toFixed(0).padStart(3)}  cells ${(s.world.sonsCells[l.id] ?? 0).toFixed(1)}`,
    );
  }
}
