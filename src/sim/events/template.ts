// Card text templates (ARCHITECTURE.md §8): "{friend.name} drags you from the rubble…". A variable is
// `{root.field}`: root is `player`, `here` (the player's location) or a role from the event's cast.
// render() fills them in; templateProblems() finds the ones that could fail, for the content linter.

import { CLANS } from '../constants';
import { rngFor } from '../rng';
import type { GameState, NpcId } from '../types';
import { playerClanTag } from './clan';
import { evaluateAll } from './conditions';
import type { Effect, EventContext, EventDef } from './dsl';

export interface TemplateVar {
  root: string;
  field: string;
  /** The variable as written, braces included. */
  raw: string;
}

const VAR = /\{([A-Za-z_][A-Za-z0-9_]*)\.([A-Za-z_][A-Za-z0-9_]*)\}/g;

/** Fields each root offers. Roles all share ROLE_FIELDS. */
const BUILTIN_FIELDS: Readonly<Record<string, readonly string[]>> = { player: ['name', 'clan'], here: ['name'] };
const ROLE_FIELDS: readonly string[] = ['name', 'firstName'];

/** Every `{root.field}` in the text, in order. */
export function templateVars(text: string): TemplateVar[] {
  return [...text.matchAll(VAR)].map((m) => ({ root: m[1] ?? '', field: m[2] ?? '', raw: m[0] }));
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
  return v.field === 'firstName' ? (npc.name.split(' ')[0] ?? npc.name) : npc.name;
}

/** The text with every variable filled in. Throws, naming the variable, on one it can't fill. */
export function render(text: string, state: GameState, cast: Readonly<Record<string, NpcId>>): string {
  return text.replace(VAR, (raw: string, root: string, field: string) => value({ root, field, raw }, state, cast));
}

/**
 * The waiting card's story text (EventDef.variants). Its own stream picks, so nothing else shifts, and the same state
 * always shows the same words, after a reload or in a replay.
 */
export function cardText(def: EventDef, state: GameState, ctx: EventContext): string {
  const variants = def.variants ?? [];
  const fitting = variants.filter((v) => v.when !== undefined && evaluateAll(state, v.when, ctx));
  const pool = fitting.length > 0 ? fitting : [def, ...variants.filter((v) => v.when === undefined)];
  return render(rngFor(state, 'text', def.id).pick(pool).text, state, ctx.cast);
}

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
 * when the text is shown), lone braces, and roles named after a built-in root.
 */
export function templateProblems(def: EventDef): string[] {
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
