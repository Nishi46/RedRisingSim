// Sandbox interventions (ARCHITECTURE.md §10.2), applied at the start of a season before the world systems run.
// Each one is recorded as a root `intervention` event (no causes); anything it sets in motion (a death, a war) is
// emitted as its own event caused by that root, so the world's later reactions trace back to the outside hand.
// Invalid interventions (unknown ids, dead targets, impossible wars) never throw: they are recorded with a 'rejected'
// tag and change nothing else.

import { emit } from './chronicle';
import type { Delta, EntityId, EventId, FacId, Faction, GameState, Intervention } from './types';
import { TEMPERAMENTS } from './types';
import { clampMeter, livingFactions } from './world/helpers';

const PREFIX = 'A hand from outside the story';

interface Outcome {
  text: string;
  refs: EntityId[];
  deltas?: Delta[];
  rejected?: boolean;
}

function record(draft: GameState, kind: Intervention['kind'], r: Outcome): EventId {
  return emit(draft, {
    type: 'intervention',
    text: `${PREFIX}: ${r.text}`,
    refs: r.refs,
    deltas: r.deltas ?? [],
    tags: r.rejected ? [`intervention:${kind}`, 'rejected'] : [`intervention:${kind}`],
  });
}

const rejected = (text: string, refs: EntityId[] = []): Outcome => ({ text, refs, rejected: true });

/** Only ids that exist go into refs, so a bad id never lands in the cause index. */
function known(draft: GameState, ids: (EntityId | null | undefined)[]): EntityId[] {
  return ids.filter(
    (id): id is EntityId =>
      id != null && (id in draft.npcs || id in draft.world.factions || id in draft.world.locations),
  );
}

function aliveFaction(draft: GameState, id: FacId): Faction | null {
  const f = draft.world.factions[id];
  return f?.alive ? f : null;
}

function setQuota(draft: GameState, quota: number): void {
  const throne = livingFactions(draft.world).find((f) => f.kind === 'throne');
  const refs = throne ? [throne.id] : [];
  if (!Number.isFinite(quota)) {
    record(draft, 'setQuota', rejected('the He-3 quota cannot be set to that.', refs));
    return;
  }
  const from = draft.world.quota;
  draft.world.quota = Math.max(0, quota);
  record(draft, 'setQuota', {
    text: `the He-3 quota is set to ${String(draft.world.quota)}.`,
    refs,
    deltas: throne ? [{ entity: throne.id, field: 'quota', from, to: draft.world.quota }] : [],
  });
}

function killNpc(draft: GameState, id: Intervention & { kind: 'killNpc' }): void {
  const npc = draft.npcs[id.npc];
  if (!npc?.alive) {
    const who = npc ? `${npc.name} is already dead.` : 'no such person exists.';
    record(draft, 'killNpc', rejected(who, known(draft, [id.npc])));
    return;
  }
  npc.alive = false;
  const refs: EntityId[] = npc.faction ? [npc.id, npc.faction] : [npc.id];
  const deltas: Delta[] = [{ entity: npc.id, field: 'alive', from: 1, to: 0 }];
  const root = record(draft, 'killNpc', { text: `${npc.name} is struck dead.`, refs, deltas });
  const faction = npc.faction ? draft.world.factions[npc.faction] : undefined;
  const role = faction?.alive && faction.leader === npc.id ? `, head of ${faction.name},` : '';
  // Succession (npcs system, later this tick) finds this death through the cause index.
  emit(draft, {
    type: 'npc_death',
    text: `${npc.name}${role} was struck down.`,
    refs,
    causes: [root],
    deltas,
    tags: ['intervention'],
  });
}

function forceWar(draft: GameState, iv: Intervention & { kind: 'forceWar' }): void {
  const { world } = draft;
  const refs = known(draft, [iv.attacker, iv.defender, iv.target]);
  const attacker = aliveFaction(draft, iv.attacker);
  const defender = aliveFaction(draft, iv.defender);
  const target = world.locations[iv.target];
  const reason = ((): string | null => {
    if (!attacker || !defender || !target) return 'that war cannot be declared: a side or the target is missing.';
    if (attacker.id === defender.id) return `${attacker.name} cannot make war on itself.`;
    if (target.controller !== defender.id) return `${defender.name} does not hold ${target.name}.`;
    const fighting = world.conflicts.some(
      (c) =>
        (c.attacker === attacker.id && c.defender === defender.id) ||
        (c.attacker === defender.id && c.defender === attacker.id),
    );
    return fighting ? `${attacker.name} and ${defender.name} are already in conflict.` : null;
  })();
  if (reason !== null || !attacker || !defender || !target) {
    record(draft, 'forceWar', rejected(reason ?? 'that war cannot be declared.', refs));
    return;
  }
  const root = record(draft, 'forceWar', {
    text: `${attacker.name} is driven to war against ${defender.name} over ${target.name}.`,
    refs,
  });
  const origin = emit(draft, {
    type: 'war_declared',
    text: `${attacker.name} declared war on ${defender.name} and marched on ${target.name}.`,
    refs,
    causes: [root],
    tags: ['intervention'],
  });
  world.conflicts.push({
    id: `cfl_${String(draft.turn)}_${attacker.id}_iv`,
    kind: 'war',
    attacker: attacker.id,
    defender: defender.id,
    target: target.id,
    startedTurn: draft.turn,
    defenderLossStreak: 0,
    origin,
  });
}

function setTemperament(draft: GameState, iv: Intervention & { kind: 'setTemperament' }): void {
  const f = aliveFaction(draft, iv.faction);
  const valid = (TEMPERAMENTS as readonly string[]).includes(iv.temperament);
  if (!f || !valid) {
    const text = f ? `${f.name} cannot turn ${iv.temperament}.` : 'no such living faction exists.';
    record(draft, 'setTemperament', rejected(text, known(draft, [iv.faction])));
    return;
  }
  f.temperament = iv.temperament;
  record(draft, 'setTemperament', { text: `${f.name} turns ${iv.temperament}.`, refs: [f.id] });
}

function setOppression(draft: GameState, iv: Intervention & { kind: 'setOppression' }): void {
  const loc = draft.world.locations[iv.location];
  if (!loc || !Number.isFinite(iv.oppression)) {
    const text = loc ? `oppression at ${loc.name} cannot be set to that.` : 'no such place exists.';
    record(draft, 'setOppression', rejected(text, known(draft, [iv.location])));
    return;
  }
  const from = loc.oppression;
  loc.oppression = clampMeter(iv.oppression);
  record(draft, 'setOppression', {
    text: `oppression at ${loc.name} is set to ${String(loc.oppression)}.`,
    refs: known(draft, [loc.id, loc.controller]),
    deltas: [{ entity: loc.id, field: 'oppression', from, to: loc.oppression }],
  });
}

/** Applies each intervention in order, on the draft of the season about to run. */
export function applyInterventions(draft: GameState, interventions: readonly Intervention[]): void {
  for (const iv of interventions) {
    switch (iv.kind) {
      case 'setQuota':
        setQuota(draft, iv.quota);
        break;
      case 'killNpc':
        killNpc(draft, iv);
        break;
      case 'forceWar':
        forceWar(draft, iv);
        break;
      case 'setTemperament':
        setTemperament(draft, iv);
        break;
      case 'setOppression':
        setOppression(draft, iv);
        break;
    }
  }
}
