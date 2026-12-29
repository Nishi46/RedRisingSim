// You (game.md § You, the Sum panel): name, Color, where you are, the meters with this result's delta chips, the
// stats as pips, and who knows your name. The status strip is its one-line form under 1024 px.

import type { Change, Color, PlayerView, StatKey } from '../../sim';
import { signed } from './format';
import { SideLine } from './war';

const STATS: readonly (readonly [StatKey, string, string])[] = [
  ['might', 'Might', 'Might: strength and nerve in a fight or a hard shift'],
  ['cunning', 'Cunning', 'Cunning: seeing the trap, and setting one'],
  ['bearing', 'Bearing', 'Bearing: how you carry yourself; helps you pass as Gold'],
  ['lore', 'Lore', 'Lore: what you know of songs, tunnels and the Society'],
];
/** The tips that are worded for a Red's life, in a Gold's words. */
const GOLD_TIPS: Partial<Record<StatKey, string>> = {
  might: 'Might: strength and nerve in a fight',
  bearing: 'Bearing: how you carry yourself; what other Golds judge you by',
  lore: 'Lore: what you know of history, ledgers and the Society',
};
const STAT_MAX = 10;

const colorName = (c: Color) => c.charAt(0).toUpperCase() + c.slice(1);

/** The Sons' trust ladder in words (game.md § Act 3 addendum), rung 0..3; the past tense is for the end screen. */
export const SONS_TRUST = ['have given up on you', 'doubt you', 'trust you', 'trust you fully'] as const;
export const SONS_TRUSTED = ['had given up on you', 'doubted you', 'trusted you', 'trusted you fully'] as const;

/** On the rising side, at this rung of trust or below, some cells act without the player. */
const CELLS_ALONE_MAX = 1;

export const trustWord = (rung: number): string => SONS_TRUST[rung] ?? SONS_TRUST[0];

/** "House Augustus", "the Sovereign’s fleet", "the Sons of Ares": whom the player serves in Act 3. */
export function patronName(p: NonNullable<PlayerView['patron']>): string {
  return p.kind === 'house' ? p.name : p.kind === 'fleet' ? 'the Sovereign’s fleet' : 'the Sons of Ares';
}

export function Pip({ color, small = false }: { color: Color; small?: boolean }) {
  return (
    <span
      className="game-pip"
      data-small={small || undefined}
      style={{ background: `var(--color-c-${color})` }}
      aria-hidden="true"
    />
  );
}

/** Each meter's change in this result, from the result's chips: it shows until the next card. */
type MeterName = 'health' | 'morale' | 'exposure' | 'command';

export function meterDeltas(changes: readonly Change[]): Partial<Record<MeterName, number>> {
  const out: Partial<Record<MeterName, number>> = {};
  for (const c of changes) if (c.k === 'meter' && c.to !== c.from) out[c.meter] = c.to - c.from;
  return out;
}

interface MeterProps {
  label: string;
  value: number;
  tone: string;
  delta?: number;
  /** A rise is bad news (Exposure), so its chip takes the losing colour. */
  worseUp?: boolean;
}

function Meter({ label, value, tone, delta, worseUp = false }: MeterProps) {
  return (
    <div className="game-meter">
      <span className="game-small text-text-muted">{label}</span>
      <span className="game-num">{value}</span>
      <span className="game-bar" role="img" aria-label={`${label} ${String(value)} of 100`}>
        <i style={{ width: `${String(Math.max(0, Math.min(100, value)))}%`, background: `var(${tone})` }} />
      </span>
      {delta ? (
        <span
          className="game-delta"
          data-way={delta < 0 === worseUp ? 'better' : 'worse'}
          aria-label={`${label} ${delta < 0 ? 'down' : 'up'} ${String(Math.abs(delta))}`}
        >
          {signed(delta)}
        </span>
      ) : (
        <span />
      )}
    </div>
  );
}

export interface PlayerPanelProps {
  player: PlayerView;
  /** The shown result's changes, for the delta chips; [] while a card waits. */
  changes: readonly Change[];
}

export function PlayerPanel({ player, changes }: PlayerPanelProps) {
  const d = meterDeltas(changes);
  const commandNote =
    player.side === 'rising'
      ? 'your army: the more of it, the harder the Sons fight'
      : player.secretOut
        ? null
        : player.side === 'gold'
          ? 'forces loyal to you: the more, the harder the houses fight'
          : 'forces loyal to you, not to your patron';
  const cellsAlone = player.side === 'rising' && (player.sonsTrust ?? 0) <= CELLS_ALONE_MAX;
  // Born Gold (the heir): the face is their own, and the secret is what they did.
  const gold = player.trueColor === 'gold';
  return (
    <div className="game-you">
      <span className="eyebrow" aria-hidden="true">
        Sum
      </span>
      <h2 className="panel-title">You</h2>
      <p className="game-name">{player.name}</p>
      {gold ? (
        <>
          <div>
            <Pip color="gold" />
            Gold
            {player.secretOut ? (
              <span className="text-text-faint"> · a traitor, as everyone knows</span>
            ) : (
              player.affiliation && <span className="text-text-faint"> · {player.affiliation}</span>
            )}
          </div>
          {player.passing && <div className="game-secret">guilty of treason, a secret</div>}
        </>
      ) : player.secretOut ? (
        <>
          <div>
            <Pip color={player.trueColor} />
            {colorName(player.trueColor)} <span className="text-text-faint">· as everyone knows</span>
          </div>
          <div className="game-secret">
            <Pip color={player.presentedColor} small />
            with a {colorName(player.presentedColor)}’s face
          </div>
        </>
      ) : player.passing ? (
        <>
          <div>
            <Pip color={player.presentedColor} />
            {colorName(player.presentedColor)} <span className="text-text-faint">· seen by all</span>
          </div>
          <div className="game-secret">
            <Pip color={player.trueColor} small />
            born {colorName(player.trueColor)}, a secret
          </div>
        </>
      ) : (
        <div>
          <Pip color={player.presentedColor} />
          {colorName(player.presentedColor)}
          {player.affiliation && <span className="text-text-faint"> · {player.affiliation}</span>}
        </div>
      )}
      <div className="game-small mt-1 text-text-muted">
        {player.dead
          ? 'dead since the last battle'
          : player.away
            ? 'gone where nobody knows you'
            : `at ${player.location.name}`}
        {player.servingFallen ? ' · serving the Society' : player.patron && ` · serving ${patronName(player.patron)}`}
      </div>
      {player.side && player.standard && <SideLine side={player.side} standard={player.standard} />}

      {!player.dead && (
        <>
          <h3 className="section-title">Body and spirit</h3>
          <Meter label="Health" value={player.health} tone="--color-text" delta={d.health} />
          <Meter label="Morale" value={player.morale} tone="--color-ring" delta={d.morale} />
        </>
      )}
      {player.exposure !== null && (
        <>
          <Meter label="Exposure" value={player.exposure} tone="--color-sons" delta={d.exposure} worseUp />
          {!(gold && player.secretOut) && (
            <div className="game-secret game-meter-note">
              how close the world is to finding {gold ? 'out what you did' : 'you out'}
            </div>
          )}
        </>
      )}
      {player.command !== null && (
        <>
          <Meter label="Command" value={player.command} tone="--color-c-gold" delta={d.command} />
          {commandNote && <div className="game-secret game-meter-note">{commandNote}</div>}
        </>
      )}
      {(player.sonsGone || player.sonsTrust !== null) && (
        <div className="game-trust">
          <span className="game-pip" data-small="" style={{ background: 'var(--color-sons)' }} aria-hidden="true" />
          {player.sonsGone
            ? 'The Sons are gone'
            : `The Sons ${trustWord(player.sonsTrust ?? 0)}${cellsAlone ? '. Some cells act without you' : ''}`}
        </div>
      )}

      <h3 className="section-title">What you are</h3>
      {STATS.map(([key, label, tip]) => (
        <div key={key} className="game-stat" title={(gold ? GOLD_TIPS[key] : undefined) ?? tip}>
          <span className="game-small text-text-muted">{label}</span>
          <span className="game-num">{player.stats[key]}</span>
          <span aria-hidden="true">
            {Array.from({ length: STAT_MAX }, (_, i) => (
              <i key={i} className="game-sq" data-on={i < player.stats[key] || undefined} />
            ))}
          </span>
        </div>
      ))}

      <h3 className="section-title">Known to</h3>
      {player.reputation.length === 0 ? (
        <p className="empty">No one of note knows your name yet.</p>
      ) : (
        <ul className="game-rows">
          {player.reputation.map((r) => (
            <li key={r.faction.id} className="game-row">
              <span>{r.faction.name}</span>
              <span className="game-num">
                {signed(r.value)} <span className="game-small text-text-faint">{r.word}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The one-line You under 1024 px: a button that opens the full panel. */
export function StatusStrip({ player, open, onToggle }: { player: PlayerView; open: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      id="game-status-strip"
      className="game-strip panel"
      aria-expanded={open}
      aria-label={`${player.name}: ${player.dead ? 'dead' : `health ${String(player.health)}, morale ${String(player.morale)}`}. Show your full panel`}
      onClick={onToggle}
    >
      <Pip color={player.secretOut ? player.trueColor : player.presentedColor} />
      <b className="font-semibold">{player.name}</b>
      {player.dead ? (
        <span>Dead</span>
      ) : (
        <>
          <span>
            Health <span className="game-num">{player.health}</span>
          </span>
          <span>
            Morale <span className="game-num">{player.morale}</span>
          </span>
        </>
      )}
      {player.command !== null && (
        <span className="game-strip-wide">
          Command <span className="game-num">{player.command}</span>
        </span>
      )}
      <span className="game-strip-caret text-text-faint" aria-hidden="true">
        {open ? '▴' : '▾'}
      </span>
    </button>
  );
}
