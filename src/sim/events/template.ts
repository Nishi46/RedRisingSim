// Card text templates (ARCHITECTURE.md §8): "{friend.name} drags you from the rubble…". A variable is
// `{root.field}`: root is `player`, `here` (the player's location) or a role from the event's cast; or `{place}`, the
// place the card picked from the map (EventDef.place), which reads well in the middle of a sentence too.
// render() fills them in; templateProblems() finds the ones that could fail, for the content linter.

import { CLANS } from '../constants';
import { rngFor } from '../rng';
import type { GameState, LocId, NpcId } from '../types';
import { playerClanTag } from './clan';
import { midSentence } from '../world/helpers';
import { evaluateAll } from './conditions';
import type { Effect, EventContext, EventDef } from './dsl';

export interface TemplateVar {
  root: string;
  /** '' for {place}, which has none. */
  field: string;
  /** The variable as written, braces included. */
  raw: string;
}

const VAR = /\{(?:place|([A-Za-z_][A-Za-z0-9_]*)\.([A-Za-z_][A-Za-z0-9_]*))\}/g;
/** What comes before a word that starts a sentence or a quotation: nothing, a paragraph break, or . ! ? and a space. */
const SENTENCE_START = /(?:^|\n\s*\n|[.!?…]["'”’)]*\s+|["“‘])["'“‘(]*$/;

/** Fields each root offers. Roles all share ROLE_FIELDS. */
const BUILTIN_FIELDS: Readonly<Record<string, readonly string[]>> = {
  player: ['name', 'clan'],
  here: ['name'],
  place: [],
};
const ROLE_FIELDS: readonly string[] = ['name', 'firstName'];

/** Every `{root.field}` and `{place}` in the text, in order. */
export function templateVars(text: string): TemplateVar[] {
  return [...text.matchAll(VAR)].map((m) => ({ root: m[1] ?? 'place', field: m[2] ?? '', raw: m[0] }));
}

function isBuiltin(root: string): boolean {
  return Object.hasOwn(BUILTIN_FIELDS, root);
}

function fieldsOf(root: string): readonly string[] {
  return isBuiltin(root) ? (BUILTIN_FIELDS[root] ?? []) : ROLE_FIELDS;
}

/** The player's clan by its short name ("Lambda"), or "the clan" when their family has none. */
function clanName(state: GameState): string {
  const tag = playerClanTag(state);
  return (tag === null ? undefined : CLANS[tag]?.place) ?? 'the clan';
}

const firstNameOf = (name: string): string => name.split(' ')[0] ?? name;

function value(v: TemplateVar, state: GameState, cast: Readonly<Record<string, NpcId>>): string {
  if (!fieldsOf(v.root).includes(v.field)) {
    throw new Error(`Template variable ${v.raw}: '${v.root}' has no field '${v.field}'`);
  }
  if (isBuiltin(v.root)) {
    const player = state.player;
    if (player === null) throw new Error(`Template variable ${v.raw} needs a player, and there is none`);
    if (v.root === 'player') return v.field === 'clan' ? clanName(state) : player.name;
    const here = state.world.locations[player.location];
    if (!here) throw new Error(`Template variable ${v.raw}: unknown location ${player.location}`);
    return here.name;
  }
  const id = Object.hasOwn(cast, v.root) ? cast[v.root] : undefined;
  if (id === undefined) throw new Error(`Template variable ${v.raw}: role '${v.root}' is not bound`);
  const npc = state.npcs[id];
  if (!npc) throw new Error(`Template variable ${v.raw}: role '${v.root}' is bound to unknown NPC ${id}`);
  if (v.field !== 'firstName') return npc.name;
  const first = firstNameOf(npc.name);
  // Two people on one card can share a first name; then only the whole name tells them apart.
  const shared = Object.values(cast).some((other) => {
    const name = other === id ? undefined : state.npcs[other]?.name;
    return name !== undefined && firstNameOf(name) === first;
  });
  return shared ? npc.name : first;
}

/** The card's place by name, for {place}: "The Institute" at the start of a sentence, "the Institute" inside one. */
function placeName(state: GameState, place: LocId | undefined, before: string): string {
  const name = place === undefined ? undefined : state.world.locations[place]?.name;
  if (name === undefined) {
    throw new Error(
      `Template variable {place}: the card has ${place === undefined ? 'no place' : `no place ${place}`}`,
    );
  }
  return SENTENCE_START.test(before) ? name : midSentence(name);
}

/** The text with every variable filled in. Throws, naming the variable, on one it can't fill. `place` is the card's. */
export function render(text: string, state: GameState, cast: Readonly<Record<string, NpcId>>, place?: LocId): string {
  return text.replace(VAR, (raw: string, root: string | undefined, field: string | undefined, at: number) =>
    root === undefined || field === undefined
      ? placeName(state, place, text.slice(0, at))
      : value({ root, field, raw }, state, cast),
  );
}

/**
 * Which wording a card about to be shown gets (0 is `text`, n is variant n), from the state before the draw is recorded.
 * The variants whose conditions hold come first, then the plain ones; a card that comes back in a later season moves on
 * to words it hasn't shown, and starts over when there are none. One that a chain brings back in the same season keeps
 * to the words that fit. Words written for what the player was born (a top-level `born` condition) replace all the
 * others for them: the rest may assume a past they don't have. Its own stream picks among equals, so nothing else shifts.
 */
export function nextWording(def: EventDef, state: GameState, ctx: EventContext): number {
  const fitting: number[] = [];
  const plain = [0];
  (def.variants ?? []).forEach((v, i) => {
    if (v.when === undefined) plain.push(i + 1);
    else if (evaluateAll(state, v.when, ctx)) fitting.push(i + 1);
  });
  const own = fitting.filter((i) => def.variants?.[i - 1]?.when?.some((c) => c.k === 'born'));
  const record = state.eventHistory[def.id];
  const shown = record?.words ?? [];
  const rng = rngFor(state, 'text', def.id);
  const first = own.length > 0 ? own : fitting.length > 0 ? fitting : plain;
  const groups = own.length > 0 || record?.lastFired === state.turn ? [first] : [first, plain];
  for (const group of groups) {
    const fresh = group.filter((i) => !shown.includes(i));
    if (fresh.length > 0) return rng.pick(fresh);
  }
  const oldest = Math.min(...first.map((i) => shown.lastIndexOf(i)));
  return shown[oldest] ?? 0;
}

/** The waiting card's story text (EventDef.variants), as drawn: the same words after a reload or in a replay. */
export function cardText(def: EventDef, state: GameState, ctx: EventContext): string {
  const wording = state.eventHistory[def.id]?.words?.at(-1) ?? nextWording(def, state, ctx);
  return render(def.variants?.[wording - 1]?.text ?? def.text, state, ctx.cast, ctx.place);
}

/** What the lint says about 'place' and {place} on a card that has none. */
export const NO_PLACE =
  "the card has no `place`; give it one, or trigger: 'chain' if only cards that have a place chain to it";

/** Every text an event can show, with where it was found. */
function eventTexts(def: EventDef): { where: string; text: string }[] {
  const out: { where: string; text: string }[] = [
    { where: 'title', text: def.title },
    { where: 'text', text: def.text },
    ...(def.variants ?? []).map((v, i) => ({ where: `variant ${String(i + 1)} text`, text: v.text })),
  ];
  const fromEffects = (effects: readonly Effect[], prefix: string): void => {
    effects.forEach((e, i) => {
      const at = `${prefix} effect ${String(i + 1)} (${e.k})`;
      switch (e.k) {
        case 'chronicle':
        case 'end':
          out.push({ where: `${at} text`, text: e.text });
          break;
        case 'roll':
          if (e.passText !== undefined) out.push({ where: `${at} passText`, text: e.passText });
          if (e.failText !== undefined) out.push({ where: `${at} failText`, text: e.failText });
          fromEffects(e.pass, `${at} pass`);
          fromEffects(e.fail, `${at} fail`);
          break;
        default:
          break;
      }
    });
  };
  def.choices.forEach((c, i) => {
    const at = `choice ${String(i + 1)}`;
    out.push({ where: `${at} label`, text: c.label });
    if (c.resultText !== undefined) out.push({ where: `${at} resultText`, text: c.resultText });
    fromEffects(c.effects, at);
  });
  return out;
}

/**
 * Template mistakes in an event, as messages naming the event id, where, and the variable; [] when clean.
 * Flags unknown roots and fields, roles not declared in the cast, roles that are optional (they may be unbound
 * when the text is shown), lone braces, roles named after a built-in root, and {place} on a card without one: `hasPlace`
 * is false when it neither picks a place nor gets one from the cards that chain to it.
 */
export function templateProblems(def: EventDef, hasPlace = def.place !== undefined): string[] {
  const roles = def.cast ?? {};
  const problems: string[] = [];
  for (const role of Object.keys(roles).sort()) {
    if (isBuiltin(role)) {
      problems.push(`${def.id}: cast role '${role}' has the name of a built-in variable root; rename it`);
    }
  }
  for (const { where, text } of eventTexts(def)) {
    for (const v of templateVars(text)) {
      const at = `${def.id}: ${where}: ${v.raw}`;
      if (v.root === 'place') {
        if (v.field !== '') problems.push(`${at}: 'place' has no fields; write {place}`);
        else if (!hasPlace) problems.push(`${at}: ${NO_PLACE}`);
        continue;
      }
      if (isBuiltin(v.root)) {
        if (!fieldsOf(v.root).includes(v.field)) {
          problems.push(`${at}: '${v.root}' has no field '${v.field}' (has: ${fieldsOf(v.root).join(', ')})`);
        }
        continue;
      }
      const role = Object.hasOwn(roles, v.root) ? roles[v.root] : undefined;
      if (role === undefined) {
        problems.push(`${at}: '${v.root}' is not player, here, or a role declared in cast`);
        continue;
      }
      if (!ROLE_FIELDS.includes(v.field)) {
        problems.push(`${at}: a role has no field '${v.field}' (has: ${ROLE_FIELDS.join(', ')})`);
      }
      if (role.optional === true) {
        problems.push(`${at}: role '${v.root}' is optional, so it may be unbound when this text is shown`);
      }
    }
    if (/[{}]/.test(text.replace(VAR, ''))) {
      problems.push(`${def.id}: ${where}: a lone brace that isn't part of a {role.field} variable`);
    }
  }
  return problems;
}
