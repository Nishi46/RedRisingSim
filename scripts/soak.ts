// Soak test (ARCHITECTURE.md §12–13): runs many seeds, fails on any crash or broken value, and reports how often the
// big things happen. Use it to balance: a living world should see revolts, wars and houses rise and fall.
//   npm run soak -- --seeds 50 --turns 300     (--canon: worlds that follow the books, docs/CANON_MODE.md)

import { parseArgs } from 'node:util';
import { canonContent } from '../src/content';
import { newGame, runWorld, type GameState, type WorldEventType } from '../src/sim';

const { values } = parseArgs({
  options: {
    seeds: { type: 'string', default: '50' },
    turns: { type: 'string', default: '300' },
    from: { type: 'string', default: '1' },
    canon: { type: 'boolean', default: false },
  },
});

const seeds = Number(values.seeds);
const turns = Number(values.turns);
const from = Number(values.from);
if (![seeds, turns, from].every(Number.isInteger) || seeds < 1 || turns < 0) {
  console.error('--seeds, --turns and --from must be whole numbers');
  process.exit(1);
}

const TRACKED: WorldEventType[] = [
  'revolt',
  'riot',
  'war_declared',
  'battle',
  'control_change',
  'campaign_advance',
  'house_fall',
  'succession',
  'regency',
  'lie_revealed',
  'peace',
  'quota_shortfall',
  'quota_lowered',
  'route_cut',
  'route_restored',
];

interface Run {
  seed: number;
  counts: Record<string, number>;
  fallen: string[];
  sonsHold: number;
  firstRevoltTurn: number | null;
  firstWarTurn: number | null;
}

/** Paths to any value in the state that is not a finite number, null, string or boolean. */
function brokenValues(value: unknown, path: string, out: string[]): void {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) out.push(`${path} = ${String(value)}`);
  } else if (Array.isArray(value)) {
    value.forEach((v, i) => {
      brokenValues(v, `${path}[${String(i)}]`, out);
    });
  } else if (value !== null && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) brokenValues(v, `${path}.${k}`, out);
  }
}

function outOfRange(s: GameState): string[] {
  const out: string[] = [];
  for (const l of Object.values(s.world.locations)) {
    for (const k of ['unrest', 'oppression', 'resentment'] as const) {
      if (l[k] < 0 || l[k] > 100) out.push(`${l.id}.${k} = ${String(l[k])}`);
    }
    if (l.garrison < 0) out.push(`${l.id}.garrison = ${String(l.garrison)}`);
    if (!(l.controller in s.world.factions)) out.push(`${l.id}.controller = ${l.controller} (unknown)`);
  }
  for (const f of Object.values(s.world.factions)) {
    if (f.power < 0 || f.power > 100) out.push(`${f.id}.power = ${String(f.power)}`);
    if (f.wealth < 0) out.push(`${f.id}.wealth = ${String(f.wealth)}`);
    if (f.reserve < 0) out.push(`${f.id}.reserve = ${String(f.reserve)}`);
  }
  return out;
}

const runs: Run[] = [];
const failures: string[] = [];
const started = performance.now();

for (let seed = from; seed < from + seeds; seed++) {
  let end: GameState;
  try {
    end = runWorld(newGame({ seed, content: canonContent, canon: values.canon }), turns);
  } catch (err) {
    failures.push(`seed ${String(seed)}: crashed: ${err instanceof Error ? (err.stack ?? err.message) : String(err)}`);
    continue;
  }
  const broken: string[] = [];
  brokenValues(end, 'state', broken);
  broken.push(...outOfRange(end));
  if (broken.length > 0) failures.push(`seed ${String(seed)}: ${broken.slice(0, 5).join('; ')}`);

  const counts: Record<string, number> = {};
  for (const t of TRACKED) counts[t] = 0;
  for (const e of end.chronicle) if (e.type in counts) counts[e.type] = (counts[e.type] ?? 0) + 1;
  counts.blockade = end.chronicle.filter((e) => e.type === 'route_cut' && e.tags.includes('blockade')).length;
  runs.push({
    seed,
    counts,
    fallen: Object.values(end.world.factions)
      .filter((f) => !f.alive)
      .map((f) => f.id),
    sonsHold: Object.values(end.world.locations).filter((l) => l.controller === 'fac_sons').length,
    firstRevoltTurn: end.chronicle.find((e) => e.type === 'revolt')?.turn ?? null,
    firstWarTurn: end.chronicle.find((e) => e.type === 'war_declared')?.turn ?? null,
  });
}

const seconds = (performance.now() - started) / 1000;
const pct = (n: number) => `${((100 * n) / Math.max(1, runs.length)).toFixed(0)}%`;
const median = (xs: number[]) => {
  if (xs.length === 0) return '—';
  const s = [...xs].sort((a, b) => a - b);
  return String(s[Math.floor(s.length / 2)]);
};
const dist = (xs: number[]) => `min ${String(Math.min(...xs))} · median ${median(xs)} · max ${String(Math.max(...xs))}`;

console.log(
  `Soak: ${String(seeds)} seeds × ${String(turns)} seasons in ${seconds.toFixed(1)} s ` +
    `(${String(runs.length)} completed, ${String(failures.length)} failed)\n`,
);
if (runs.length > 0) {
  console.log('Per run:');
  for (const t of [...TRACKED, 'blockade']) {
    const xs = runs.map((r) => r.counts[t] ?? 0);
    console.log(`  ${t.padEnd(15)} ${dist(xs).padEnd(36)} at least once in ${pct(xs.filter((x) => x > 0).length)}`);
  }
  const firstRevolts = runs.map((r) => r.firstRevoltTurn).filter((t) => t !== null);
  const firstWars = runs.map((r) => r.firstWarTurn).filter((t) => t !== null);
  console.log(`\n  first revolt at season ${median(firstRevolts)} (median) · first war at season ${median(firstWars)}`);
  console.log(`  Sons hold land at the end in ${pct(runs.filter((r) => r.sonsHold > 0).length)} of runs`);

  const falls: Record<string, number> = {};
  for (const r of runs) for (const f of r.fallen) falls[f] = (falls[f] ?? 0) + 1;
  const fallText = Object.entries(falls)
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([f, n]) => `${f} ${pct(n)}`)
    .join(' · ');
  console.log(`  fallen by the end: ${fallText || 'none'}`);
}

if (failures.length > 0) {
  console.error(`\n${String(failures.length)} failed:`);
  for (const f of failures) console.error(`  ${f}`);
  process.exit(1);
}
