// How each game ends, in words (game.md § End screen and the addenda): the heading, the subline and the card's strip. Act
// 4's record is read first, then the Strike's, then the endings any act can have.

import type { EndStatus, EoFate, Placement, RunSummary } from '../../sim';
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
    const secret = s.knifeMissed
      ? 'The Sons have named you traitor.'
      : s.keepers.some((k) => k.alive && !k.kept)
        ? 'A Red someone may yet name.'
        : 'A Red no one will ever know.';
    return {
      heading: KEPT_POWER,
      sub: `Peerless Scarred, ${where}. ${secret}`,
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

/**
 * Act 4's endings, or null for a game without them (a story stopped on the morning after has Act 3's). With the map read,
 * only a death written on that last card can end it dead; broken, exposed and every earlier death leave no outcome.
 */
function act4End(status: EndStatus, s: RunSummary, name: string): Ending | null {
  if (s.act4 === null) return null;
  const { side, changedSides, outcome, fate, held } = s.act4;
  const rising = side === 'rising';
  if (status === 'exposed')
    return {
      ...ENDINGS.exposed,
      sub: s.eo ? (darrowSub(status, s.eo, name) ?? undefined) : 'The Society knows you were born Red.',
    };
  const dead = (sub: string): Ending => ({ ...ENDINGS.dead, sub });
  if (outcome === null || status === 'broken') {
    const line = !rising
      ? 'With a Gold’s face on.'
      : held.length === 0
        ? 'The Sons hold nothing.'
        : 'The rising goes on without you.';
    const eo = s.eo ? darrowSub(status, s.eo, name) : null;
    return { ...ENDINGS[status], sub: eo === null ? line : `${line} ${eo}` };
  }
  if (rising) {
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
    return { heading: 'You went back underground.', sub: 'The rising was crushed, and you lived.', surface: 'act1' };
  }
  if (status === 'dead') return dead(outcome === 'freed' ? 'On the side that lost Mars.' : 'With a Gold’s face on.');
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
    sub: 'The Society has won, and the mine you were born in is its own again.',
    surface: 'act3',
  };
}

export function endingOf(status: EndStatus, s: RunSummary, name: string): Ending {
  const end =
    act4End(status, s, name) ??
    act3End(status, s) ??
    (status === 'won' ? { ...ENDINGS.won, ...wonHeading(s.placement) } : ENDINGS[status]);
  const sub = end.sub ?? (s.eo ? darrowSub(status, s.eo, name) : null);
  return { heading: end.heading, surface: end.surface, ...(sub ? { sub } : {}) };
}
