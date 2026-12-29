import type { ChoiceDef, Condition, Effect, EventDef, TextVariant } from '../../sim/events/dsl';
import { forBorn } from './playing';

// Sorting the shared cards for the heir (docs/GOLD_STORY.md, ticket G.2). Every card of Acts 2-4 and the world gets one
// of three verdicts: open to all, as it stands (a card nobody lists here); Red only; or split, with a version of its own
// for a Gold. A card whose text alone needs other words has a variant with a top-level `born` condition instead, and is
// open to all. Each act's verdicts are in its gold.ts.

/** What a Gold's version changes about one choice. The rest stays as the Red's card has it, numbers included. */
export interface GoldChoice {
  label?: string;
  result?: string;
  /** The words of the choice's first roll, for a pass and a fail. */
  pass?: string;
  fail?: string;
  /** Replaces the effects. */
  effects?: Effect[];
  /** Added to the choice's own requirements. */
  requires?: Condition[];
  /** It is an act of treason, so a Gold who takes it has a secret from then on. */
  treason?: true;
}

export interface GoldVersion {
  title?: string;
  /** Replaces the text. The Red's variants go with it, all but those in `keep` (1 is the first). */
  text?: string;
  keep?: number[];
  /** Other wordings for a Gold, after the kept ones. */
  variants?: TextVariant[];
  /** Added to the card's own conditions. */
  conditions?: Condition[];
  cast?: EventDef['cast'];
  /** By the choice's place on the card, from 1. */
  choices?: Partial<Record<1 | 2 | 3 | 4, GoldChoice>>;
}

export type Verdict = 'red only' | GoldVersion;

/** What a Red-instinct choice is for a Gold: conscience. The cost in exposure is the same. */
export const CONSCIENCE_TAG = 'conscience';

/** The id of a card's Gold version. Not `_gold`: in Act 4 that is the side of the war a card is played on. */
export const goldId = (id: string): string => `${id}_heir`;

/** The list with each verdict carried out. A split card is followed by its Gold version. */
export function sortForBorn(defs: readonly EventDef[], verdicts: Readonly<Record<string, Verdict>>): EventDef[] {
  const unknown = Object.keys(verdicts).filter((id) => !defs.some((d) => d.id === id));
  if (unknown.length > 0) throw new Error(`Verdicts on cards that aren't in the list: ${unknown.join(', ')}`);
  return defs.flatMap((def) => {
    const verdict = verdicts[def.id];
    if (verdict === undefined) return [def];
    return [...forBorn('red', [def]), ...(verdict === 'red only' ? [] : forBorn('gold', [goldVersion(def, verdict)]))];
  });
}

function goldVersion(def: EventDef, v: GoldVersion): EventDef {
  const { variants: old = [], ...rest } = def;
  const missing = Object.keys(v.choices ?? {}).filter((n) => !def.choices[Number(n) - 1]);
  if (missing.length > 0)
    throw new Error(`${def.id}: its Gold version changes choice ${missing.join(', ')}, which it lacks`);
  const kept = v.text === undefined && !v.keep ? old : old.filter((_, i) => v.keep?.includes(i + 1));
  const variants = [...kept, ...(v.variants ?? [])];
  return {
    ...rest,
    id: goldId(def.id),
    title: v.title ?? def.title,
    text: v.text ?? def.text,
    ...(variants.length > 0 ? { variants } : {}),
    ...(v.cast ? { cast: v.cast } : {}),
    conditions: [...(def.conditions ?? []), ...(v.conditions ?? [])],
    choices: def.choices.map((c, i) => goldChoice(def.id, c, v.choices?.[(i + 1) as 1 | 2 | 3 | 4])),
  };
}

function goldChoice(id: string, c: ChoiceDef, g: GoldChoice = {}): ChoiceDef {
  const tags = [
    ...(c.tags ?? []).map((t) => (t === 'redInstinct' ? CONSCIENCE_TAG : t)),
    ...(g.treason ? ['treason'] : []),
  ];
  const result = g.result ?? c.resultText;
  const requires = [...(c.requires ?? []), ...(g.requires ?? [])];
  return {
    label: g.label ?? c.label,
    ...(requires.length > 0 ? { requires } : {}),
    effects: reworded(id, g.effects ?? c.effects, g),
    ...(result === undefined ? {} : { resultText: result }),
    ...(tags.length > 0 ? { tags } : {}),
  };
}

/** The effects with the first roll's words changed. */
function reworded(id: string, effects: Effect[], { pass, fail }: GoldChoice): Effect[] {
  if (pass === undefined && fail === undefined) return effects;
  const at = effects.findIndex((e) => e.k === 'roll');
  if (at < 0) throw new Error(`${id}: its Gold version words a roll that the choice doesn't have`);
  return effects.map((e, i) =>
    i === at && e.k === 'roll'
      ? { ...e, ...(pass === undefined ? {} : { passText: pass }), ...(fail === undefined ? {} : { failText: fail }) }
      : e,
  );
}
