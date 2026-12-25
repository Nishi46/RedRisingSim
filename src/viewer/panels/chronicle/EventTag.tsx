// The outlined event tag (tokens.md § Typography, "Event tag"): the type written in Plex Mono caps, coloured by what
// kind of thing happened. The word carries the meaning; the colour only groups it.

import type { WorldEventType } from '../../../sim';

type Tone = 'war' | 'sons' | 'he3' | 'ally' | 'order' | 'fate';

const TONE_CLASS: Record<Tone, string> = {
  war: 'text-war',
  sons: 'text-sons',
  he3: 'text-he3',
  ally: 'text-ally',
  order: 'text-text-muted',
  fate: 'text-event',
};

const TAGS: Record<WorldEventType, readonly [string, Tone]> = {
  quota_shortfall: ['SHORTFALL', 'he3'],
  quota_raised: ['QUOTA', 'he3'],
  quota_lowered: ['QUOTA', 'he3'],
  crackdown: ['CRACKDOWN', 'order'],
  riot: ['RIOT', 'sons'],
  revolt: ['REVOLT', 'sons'],
  invest: ['INVEST', 'order'],
  alliance: ['ALLIANCE', 'ally'],
  scheme: ['SCHEME', 'order'],
  scheme_exposed: ['EXPOSED', 'order'],
  petition: ['PETITION', 'order'],
  arbitration: ['ARBITRATION', 'order'],
  house_punished: ['PUNISHED', 'order'],
  knights_sent: ['KNIGHTS', 'order'],
  recruit: ['RECRUIT', 'sons'],
  sabotage: ['SABOTAGE', 'sons'],
  infiltrate: ['INFILTRATE', 'sons'],
  lie_revealed: ['LIE BROKEN', 'sons'],
  war_declared: ['WAR', 'war'],
  battle: ['BATTLE', 'war'],
  control_change: ['LAND', 'war'],
  peace: ['PEACE', 'ally'],
  house_fall: ['FALLEN', 'war'],
  campaign_advance: ['CAMPAIGN', 'war'],
  route_cut: ['ROUTE CUT', 'he3'],
  route_restored: ['ROUTE OPEN', 'he3'],
  npc_death: ['DEATH', 'order'],
  birth: ['BIRTH', 'order'],
  succession: ['SUCCESSION', 'order'],
  succession_disputed: ['DISPUTED', 'order'],
  dispute_ended: ['DISPUTE', 'order'],
  regency: ['REGENT', 'order'],
  regency_ended: ['REGENT', 'order'],
  intervention: ['HAND OF FATE', 'fate'],
  story: ['STORY', 'fate'],
  suspicion: ['SUSPICION', 'fate'],
};

export const eventTagText = (type: WorldEventType): string => TAGS[type][0];

export function EventTag({ type }: { type: WorldEventType }) {
  const [text, tone] = TAGS[type];
  return (
    <span
      className={`truncate rounded-panel border border-current px-1 text-center font-mono text-[9.5px] leading-4 font-semibold tracking-[0.08em] uppercase ${TONE_CLASS[tone]}`}
    >
      {text}
    </span>
  );
}
