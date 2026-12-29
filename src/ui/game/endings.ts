// How each game ends, in words (game.md § End screen and the addenda): the heading, the subline and the card's strip. Act
// 4's record is read first, then the Strike's, then the endings any act can have.

import type { EndStatus, EoFate, HeirRun, Placement, RisingOutcome, RunSummary } from '../../sim';
import type { SurfaceKind } from './Surface';
import { freedWords, placesWords } from './war';

export interface Ending {
  heading: string;
  sub?: string;
  surface: SurfaceKind;
}

/** The Strike's two wins, which "Let the story end here" also leads to: its note quotes them. */
export const ROSE = 'You rose.';
export const KEPT_POWER = 'You kept your power.';

const ENDINGS: Record<EndStatus, Ending> = {
  dead: { heading: 'You died.', surface: 'dark' },
  broken: { heading: 'You broke.', surface: 'dark' },
  exposed: { heading: 'You were found out.', surface: 'exposed' },
  quiet: { heading: 'You chose a quiet life.', surface: 'act1' },
  won: { heading: 'You made it.', surface: 'act2' },
};

/** A win's heading names where Placement sent the player (Act 2's end). */
function wonHeading(placement: Placement | null): { heading: string; sub?: string } {
  if (placement === null) return { heading: 'You made it.' };
  switch (placement.kind) {
    case 'house':
      return { heading: 'You were placed.', sub: `Peerless Scarred, with ${placement.name}.` };
    case 'fleet':
      return { heading: 'You were placed.', sub: 'Peerless Scarred, in the Sovereign’s fleet.' };
    case 'sons':
      return { heading: 'You made it out.', sub: 'The Sons pulled you back from the Institute.' };
  }
}

const HOUSE_GOES_ON = 'Your house goes on without you.';

/** The heir's own words for the endings any act can have (game.md § A Gold of a small house addendum). */
function heirEnd(status: EndStatus, s: RunSummary, { treason, houseLives, spared }: HeirRun): Ending | null {
  switch (status) {
    case 'won':
      if (s.acts.length > 1) return null;
      return {
        heading: 'You left for the Institute.',
        sub: treason === 'none' ? 'With nothing to hide.' : 'With a secret nobody has found.',
        surface: 'court',
      };
    case 'exposed':
      return {
        heading: 'You were named a traitor.',
        sub: !houseLives
          ? 'You were the last of your house.'
          : spared
            ? 'You said it was only ever you, and they left your house alone.'
            : 'Your house falls with you.',
        surface: 'exposed',
      };
    case 'dead':
      return { ...ENDINGS.dead, sub: houseLives ? HOUSE_GOES_ON : 'Your house ends with you.' };
    case 'broken':
      return { ...ENDINGS.broken, sub: houseLives ? HOUSE_GOES_ON : 'Your house was already gone.' };
    case 'quiet':
      return { ...ENDINGS.quiet, surface: 'court' };
  }
}

/** What became of the heir once the map was read, said after the war's own line. */
const AFTER_WAR: Record<NonNullable<HeirRun['end']>, string> = {
  free: 'You stayed, and carried for your living.',
  servant: 'You still keep the books.',
  traitor: 'Your own people have not forgiven you.',
  house: 'You went home.',
  last: 'Your name stops with you.',
};

/** The heir's words for the endings of the war that differ from a Red's; null where the shared ones do. */
function heirAfterWar(status: EndStatus, act4: NonNullable<RunSummary['act4']>, end: HeirRun['end']): Ending | null {
  const { side, outcome, fate } = act4;
  if (status === 'dead') {
    if (side === 'gold') return end === 'traitor' ? { ...ENDINGS.dead, sub: 'You read them the true count.' } : null;
    if (outcome !== 'crushed') return null;
    if (end === 'free') return { ...ENDINGS.dead, sub: 'The rising was crushed. You died among them.' };
    return end === 'traitor'
      ? { ...ENDINGS.dead, sub: 'The rising was crushed. You gave yourself up for the others.' }
      : null;
  }
  if (side === 'rising' && outcome === 'crushed')
    return { heading: 'You slipped away.', sub: 'The rising was crushed.', surface: 'court' };
  if (side === 'gold' && outcome === 'freed' && fate === 'unmasked')
    return {
      heading: 'You told them what you did.',
      sub: 'Mars is free, and it knows whose side you were on.',
      surface: 'rising',
    };
  return null;
}

/** An ending of the war with the heir's own end after it, where that adds something true. */
function withAfterWar(end: Ending, status: EndStatus, s: RunSummary): Ending {
  const own = s.heir?.end;
  if (!own || !s.act4 || status === 'dead' || s.act4.fate === 'unmasked') return end;
  // Luna is not home.
  if (own === 'house' && s.act4.fate === 'fled') return end;
  return { ...end, sub: [end.sub, AFTER_WAR[own]].filter(Boolean).join(' ') };
}

/** What is left of the secret of someone who kept their power. */
function keptSecret(s: RunSummary): string {
  if (s.knifeMissed) return 'The Sons have named you traitor.';
  const loose = s.keepers.some((k) => k.alive && !k.kept);
  if (!s.heir) return loose ? 'A Red someone may yet name.' : 'A Red no one will ever know.';
  if (s.heir.treason === 'none') return 'You had nothing to hide.';
  return loose ? 'Somebody may yet name you.' : 'Nobody will ever know what you did.';
}

/** The Strike's endings (game.md § Act 3 addendum), from runSummary's ending; null when the Strike never came. */
function act3End(status: EndStatus, s: RunSummary): Ending | null {
  if (s.ending === 'knifed' && status === 'dead')
    return { heading: 'You died.', sub: 'The Sons’ knife found you.', surface: 'dark' };
  if (s.ending === 'rising' && status === 'won')
    return {
      heading: ROSE,
      // At rung 0, or with the Sons destroyed, the player struck without them (the Strike's 'alone' band).
      sub:
        s.sonsTrust === 0 || s.sonsGone
          ? 'The mines are burning, and you lit them alone.'
          : 'The mines are burning, and the Sons have their Gold.',
      surface: 'rising',
    };
  if (s.ending === 'gold' && status === 'won') {
    const where =
      s.patron?.kind === 'house'
        ? `with ${s.patron.name}`
        : s.patron?.kind === 'fleet'
          ? 'in the Sovereign’s fleet'
          : 'still among the Golds';
    // The Sons' knife, survived, has named you; and a living keeper who might talk still can.
    return {
      heading: KEPT_POWER,
      sub: `Peerless Scarred, ${where}. ${keptSecret(s)}`,
      surface: 'act3',
    };
  }
  if (s.ending === 'fallen' && status === 'dead')
    return { heading: 'You died.', sub: 'The Strike failed.', surface: 'dark' };
  return null;
}

/** Darrow's subline on the endings that have none of their own, by whether Eo is alive at the end; null for a win. */
function darrowSub(status: EndStatus, eo: EoFate, name: string): string | null {
  switch (status) {
    case 'quiet':
      if (!eo.alive) return 'Without Eo.';
      return eo.fate === 'silenced' ? 'With Eo beside you, and no songs.' : 'With Eo beside you.';
    case 'dead':
      return eo.alive ? 'Eo outlives you.' : 'Eo went before you.';
    case 'broken':
      return eo.alive ? 'Eo is still alive.' : 'Eo was already gone.';
    case 'exposed':
      return `They know you for ${name}.`;
    case 'won':
      return null;
  }
}

const goldSide = (s: RunSummary): string => (s.heir ? 'On the Society’s side.' : 'With a Gold’s face on.');

/**
 * Act 4's endings, or null for a game without them (a story stopped on the morning after has Act 3's). With the map read,
 * only a death written on that last card can end it dead; broken, exposed and every earlier death leave no outcome.
 */
function act4End(status: EndStatus, s: RunSummary, name: string): Ending | null {
  if (s.act4 === null) return null;
  const { side, outcome, held } = s.act4;
  const rising = side === 'rising';
  const onGoldSide = goldSide(s);
  if (status === 'exposed')
    return {
      ...ENDINGS.exposed,
      sub: s.eo ? (darrowSub(status, s.eo, name) ?? undefined) : 'The Society knows you were born Red.',
    };
  if (outcome === null || status === 'broken') {
    const line = !rising
      ? onGoldSide
      : held.length === 0
        ? 'The Sons hold nothing.'
        : 'The rising goes on without you.';
    const eo = s.eo ? darrowSub(status, s.eo, name) : null;
    return { ...ENDINGS[status], sub: eo === null ? line : `${line} ${eo}` };
  }
  if (s.heir) {
    const own = heirAfterWar(status, s.act4, s.heir.end);
    if (own) return withAfterWar(own, status, s);
  }
  return withAfterWar(warEnd(status, s, s.act4, outcome), status, s);
}

/** The war's endings that both sides of the colour line share. */
function warEnd(
  status: EndStatus,
  s: RunSummary,
  { side, changedSides, fate, held }: NonNullable<RunSummary['act4']>,
  outcome: RisingOutcome,
): Ending {
  const dead = (sub: string): Ending => ({ ...ENDINGS.dead, sub });
  if (side === 'rising') {
    if (outcome === 'freed') {
      if (status === 'dead') return dead('Mars is free. You did not live to see it.');
      return {
        heading: changedSides === null ? 'You freed Mars.' : 'You helped free Mars.',
        sub: freedWords(held),
        surface: 'rising',
      };
    }
    if (outcome === 'truce') {
      if (status === 'dead') return dead(`The Sons keep ${placesWords(held)}. You did not live to see the border.`);
      return {
        heading: changedSides === null ? 'You won a border.' : 'You helped win a border.',
        sub: `The Sons hold ${placesWords(held)}. The Society keeps the rest.`,
        surface: 'rising',
      };
    }
    if (status === 'dead') return dead('The rising was crushed.');
    return {
      heading: 'You went back underground.',
      sub: 'The rising was crushed, and you lived.',
      surface: 'act1',
    };
  }
  if (status === 'dead') return dead(outcome === 'freed' ? 'On the side that lost Mars.' : goldSide(s));
  if (outcome === 'freed')
    return fate === 'unmasked'
      ? { heading: 'You took off the mask.', sub: 'Mars is free, and it knows you were born Red.', surface: 'rising' }
      : { heading: 'You fled to Luna.', sub: 'Mars is free. On Luna you are still a Gold.', surface: 'act3' };
  if (outcome === 'truce')
    return {
      heading: 'You signed the truce.',
      sub: `For the Society. The Sons keep ${placesWords(held)}.`,
      surface: 'act3',
    };
  return {
    heading: 'You were on the winning side.',
    sub: `The Society has won, and ${s.heir ? 'Lykos' : 'the mine you were born in'} is its own again.`,
    surface: 'act3',
  };
}

export function endingOf(status: EndStatus, s: RunSummary, name: string): Ending {
  const own = s.heir ? heirEnd(status, s, s.heir) : null;
  const end =
    (status === 'exposed' ? own : null) ??
    act4End(status, s, name) ??
    act3End(status, s) ??
    own ??
    (status === 'won' ? { ...ENDINGS.won, ...wonHeading(s.placement) } : ENDINGS[status]);
  const sub = end.sub ?? (s.eo ? darrowSub(status, s.eo, name) : null);
  return { heading: end.heading, surface: end.surface, ...(sub ? { sub } : {}) };
}
