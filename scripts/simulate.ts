// Runs the living world from a seed and prints its chronicle (ARCHITECTURE.md §13).
//   npm run simulate -- --seed 42 --turns 200
//   npm run simulate -- --seed 42 --turns 200 --why we_00123   (cause tree for one event)
//   npm run simulate -- --seed 42 --turns 200 --summary        (end state only)
//   npm run simulate -- --canon --seed 42                      (a world that follows the books; also with --interactive)
//   npm run simulate -- --interactive --seed 42                (play Act 1 in the terminal: type a choice's number)
//   npm run simulate -- --interactive --seed 42 --choices 1,3,2 (replay those choices first, then keep playing)
//   npm run simulate -- --interactive --darrow                  (play as Darrow instead of the original Red; --heir: the Gold)

import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';
import { canonContent, darrow, heir, lykosRed } from '../src/content';
import { events } from '../src/content/events';
import {
  advance,
  buildRegistry,
  cardLines,
  causeTree,
  getPending,
  parseChoice,
  startGame,
  statusLine,
  turnLines,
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
    interactive: { type: 'boolean', default: false },
    choices: { type: 'string' },
    darrow: { type: 'boolean', default: false },
    heir: { type: 'boolean', default: false },
    canon: { type: 'boolean', default: false },
  },
});

const seed = Number(values.seed);
const turns = Number(values.turns);
if (!Number.isInteger(seed) || !Number.isInteger(turns) || turns < 0) {
  console.error('--seed and --turns must be whole numbers');
  process.exit(1);
}

if (values.interactive) {
  await play(seed, values.choices ?? '');
  process.exit(0);
}

const end = runWorld(newGame({ seed, content: canonContent, canon: values.canon }), turns);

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

/**
 * Plays the game in the terminal from the default player at the seed. Scripted choices (1-based, comma-separated) are
 * taken first; then each choice is read from stdin. The choices made are printed at the end, to replay the game.
 */
async function play(seed: number, scripted: string): Promise<void> {
  const registry = buildRegistry(events);
  const queue = scripted
    .split(',')
    .map((c) => c.trim())
    .filter((c) => c !== '');
  const made: number[] = [];
  const flags = `${values.darrow ? ' --darrow' : ''}${values.heir ? ' --heir' : ''}${values.canon ? ' --canon' : ''}`;
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY });
  const lines = rl[Symbol.asyncIterator]();
  const ask = async (): Promise<string | null> => {
    const next = queue.shift();
    if (next !== undefined) {
      console.log(`> ${next}`);
      return next;
    }
    process.stdout.write('> ');
    const r = await lines.next();
    return r.done ? null : r.value;
  };

  let state = startGame(
    newGame({
      seed,
      content: canonContent,
      player: values.heir ? heir : values.darrow ? darrow : lykosRed,
      canon: values.canon,
    }),
    registry,
  );
  console.log(`Red Rising Sim, seed ${String(seed)}. Type a choice's number; q quits.\n`);
  console.log(statusLine(state));
  while (state.status === 'playing') {
    const view = getPending(state, registry);
    if (!view) break;
    console.log('');
    for (const l of cardLines(view)) console.log(l);
    let choice: number | null = null;
    while (choice === null) {
      const input = await ask();
      if (input === null || input.trim().toLowerCase() === 'q') {
        rl.close();
        console.log(
          `\nStopped. Replay: npm run simulate -- --interactive${flags} --seed ${String(seed)} --choices ${made.join(',')}`,
        );
        return;
      }
      const parsed = parseChoice(input, view);
      if ('error' in parsed) console.log(parsed.error);
      else choice = parsed.choice;
    }
    made.push(choice + 1);
    const before = state;
    state = advance(state, { choice }, registry);
    console.log('');
    for (const l of turnLines(before, state)) console.log(l);
  }
  rl.close();
  console.log(`\nReplay: npm run simulate -- --interactive${flags} --seed ${String(seed)} --choices ${made.join(',')}`);
}
