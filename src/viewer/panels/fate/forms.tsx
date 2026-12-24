// One form per intervention kind (viewer.md § Hand of Fate). Each has entity pickers and "at season", which follows
// the timeline cursor until the user edits it. Pickers list what exists at the chosen season (or the latest computed
// one), and the form validates against that same state, so its message matches what the engine would decide.

import { useId, useMemo, useState, type SyntheticEvent, type ReactNode } from 'react';
import { TEMPERAMENTS, type FacId, type GameState, type Intervention, type LocId, type NpcId } from '../../../sim';
import {
  factionOptions,
  personOptions,
  placeOptions,
  validateIntervention,
  validateSeason,
  type Option,
  type OptionGroup,
} from './rules';

export interface FateContext {
  history: readonly GameState[];
  cursor: number;
  maxSeasons: number;
  /** The played game on the timeline, whose seasons stay as they were. */
  played?: { lastTurn: number; season: string } | null;
  apply: (turn: number, action: Intervention) => void;
}

/** The state the intervention would meet: the start of its season if computed, else the latest computed season. */
function stateAt(history: readonly GameState[], turn: number | null): GameState {
  const state = (turn === null ? undefined : history[turn]) ?? history[history.length - 1];
  if (!state) throw new Error('empty history');
  return state;
}

export const CONTROL =
  'w-full rounded-panel border border-hairline bg-glass-raised px-2 py-1 font-sans text-[12.5px] text-text ' +
  'aria-[invalid=true]:border-war';

function Field({ label, children }: { label: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="text-[11.5px] text-text-muted">
        {label}
      </label>
      {children(id)}
    </div>
  );
}

function Picker({
  label,
  value,
  onChange,
  options,
  groups,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options?: Option[];
  groups?: OptionGroup[];
}) {
  return (
    <Field label={label}>
      {(id) => (
        <select
          id={id}
          className={CONTROL}
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
          }}
        >
          <option value="">Choose…</option>
          {options?.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
          {groups?.map((g) => (
            <optgroup key={g.label} label={g.label}>
              {g.options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      )}
    </Field>
  );
}

function NumberField({
  label,
  value,
  onChange,
  invalid,
  min,
  max,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  invalid?: boolean;
  min?: number;
  max?: number;
  placeholder?: string;
}) {
  return (
    <Field label={label}>
      {(id) => (
        <input
          id={id}
          type="number"
          inputMode="numeric"
          className={`${CONTROL} font-mono`}
          value={value}
          min={min}
          max={max}
          placeholder={placeholder}
          aria-invalid={invalid ? true : undefined}
          onChange={(e) => {
            onChange(e.target.value);
          }}
        />
      )}
    </Field>
  );
}

type Build = (state: GameState) => Intervention | string;

/**
 * The shared shell: title, the kind's fields, "at season", the inline message and Apply. `build` turns the fields
 * into an action against the season's state, or returns a message when a field is missing or malformed.
 */
function InterventionForm({
  ctx,
  title,
  season,
  setSeason,
  build,
  onApplied,
  children,
}: {
  ctx: FateContext;
  title: string;
  season: string | null;
  setSeason: (v: string | null) => void;
  build: Build;
  onApplied: () => void;
  children: ReactNode;
}) {
  const titleId = useId();
  const errorId = useId();
  const [error, setError] = useState<{ text: string; season: boolean } | null>(null);
  const seasonText = season ?? String(ctx.cursor);

  const submit = (e: SyntheticEvent) => {
    e.preventDefault();
    const parsed = validateSeason(seasonText, ctx.maxSeasons, ctx.played);
    if ('error' in parsed) {
      setError({ text: parsed.error, season: true });
      return;
    }
    const state = stateAt(ctx.history, parsed.turn);
    const action = build(state);
    const problem = typeof action === 'string' ? action : validateIntervention(state, action);
    if (problem !== null || typeof action === 'string') {
      setError({ text: problem ?? 'Check the fields.', season: false });
      return;
    }
    setError(null);
    ctx.apply(parsed.turn, action);
    setSeason(null);
    onApplied();
  };

  return (
    <form
      aria-labelledby={titleId}
      aria-describedby={error ? errorId : undefined}
      noValidate
      onSubmit={submit}
      className="flex flex-col gap-2.5 rounded-panel border border-hairline bg-glass-raised p-3"
    >
      <h3 id={titleId} className="section-title mt-0">
        {title}
      </h3>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-2">{children}</div>
      <div className="flex items-end gap-2">
        <div className="w-28">
          <NumberField
            label="At season"
            value={seasonText}
            min={ctx.played?.lastTurn ?? 0}
            max={ctx.maxSeasons - 1}
            invalid={error?.season === true}
            onChange={(v) => {
              setSeason(v);
            }}
          />
        </div>
        <button type="submit" className="btn ml-auto">
          Apply
        </button>
      </div>
      {error && (
        <p id={errorId} role="alert" className="m-0 text-[12px] text-war">
          {error.text}
        </p>
      )}
    </form>
  );
}

/** Season edits are kept per form; null means "follow the cursor". */
function useSeason() {
  return useState<string | null>(null);
}

function useStateAt(ctx: FateContext, season: string | null): GameState {
  const parsed = validateSeason(season ?? String(ctx.cursor), ctx.maxSeasons);
  const turn = 'turn' in parsed ? parsed.turn : null;
  return stateAt(ctx.history, turn);
}

const num = (raw: string): number => (raw.trim() === '' ? Number.NaN : Number(raw));

export function QuotaForm({ ctx }: { ctx: FateContext }) {
  const [season, setSeason] = useSeason();
  const [quota, setQuota] = useState('');
  const state = useStateAt(ctx, season);
  return (
    <InterventionForm
      ctx={ctx}
      title="Set the quota"
      season={season}
      setSeason={setSeason}
      build={() => ({ kind: 'setQuota', quota: num(quota) })}
      onApplied={() => {
        setQuota('');
      }}
    >
      <NumberField
        label="Quota"
        value={quota}
        min={0}
        placeholder={`now ${String(state.world.quota)}`}
        onChange={setQuota}
      />
    </InterventionForm>
  );
}

export function KillForm({ ctx }: { ctx: FateContext }) {
  const [season, setSeason] = useSeason();
  const [npc, setNpc] = useState('');
  const state = useStateAt(ctx, season);
  const groups = useMemo(() => personOptions(state), [state]);
  return (
    <InterventionForm
      ctx={ctx}
      title="Strike a person dead"
      season={season}
      setSeason={setSeason}
      build={() => (npc === '' ? 'Choose a person.' : { kind: 'killNpc', npc: npc as NpcId })}
      onApplied={() => {
        setNpc('');
      }}
    >
      <Picker label="Person" value={npc} onChange={setNpc} groups={groups} />
    </InterventionForm>
  );
}

export function WarForm({ ctx }: { ctx: FateContext }) {
  const [season, setSeason] = useSeason();
  const [attacker, setAttacker] = useState('');
  const [defender, setDefender] = useState('');
  const [target, setTarget] = useState('');
  const state = useStateAt(ctx, season);
  const factions = useMemo(() => factionOptions(state), [state]);
  const places = useMemo(() => placeOptions(state), [state]);
  return (
    <InterventionForm
      ctx={ctx}
      title="Force a war"
      season={season}
      setSeason={setSeason}
      build={() =>
        attacker === ''
          ? 'Choose an attacker.'
          : defender === ''
            ? 'Choose a defender.'
            : attacker !== defender && target === ''
              ? 'Choose a target place.'
              : {
                  kind: 'forceWar',
                  attacker: attacker as FacId,
                  defender: defender as FacId,
                  target: target as LocId,
                }
      }
      onApplied={() => {
        setAttacker('');
        setDefender('');
        setTarget('');
      }}
    >
      <Picker label="Attacker" value={attacker} onChange={setAttacker} options={factions} />
      <Picker label="Defender" value={defender} onChange={setDefender} options={factions} />
      <Picker label="Target place" value={target} onChange={setTarget} groups={places} />
    </InterventionForm>
  );
}

const TEMPERAMENT_OPTIONS: Option[] = TEMPERAMENTS.map((t) => ({
  value: t,
  label: t.charAt(0).toUpperCase() + t.slice(1),
}));

export function TemperamentForm({ ctx }: { ctx: FateContext }) {
  const [season, setSeason] = useSeason();
  const [faction, setFaction] = useState('');
  const [temperament, setTemperament] = useState('');
  const state = useStateAt(ctx, season);
  const factions = useMemo(() => factionOptions(state), [state]);
  return (
    <InterventionForm
      ctx={ctx}
      title="Change a house's temperament"
      season={season}
      setSeason={setSeason}
      build={() => {
        if (faction === '') return 'Choose a house.';
        const t = TEMPERAMENTS.find((x) => x === temperament);
        return t ? { kind: 'setTemperament', faction: faction as FacId, temperament: t } : 'Choose a temperament.';
      }}
      onApplied={() => {
        setFaction('');
        setTemperament('');
      }}
    >
      <Picker label="House" value={faction} onChange={setFaction} options={factions} />
      <Picker label="Temperament" value={temperament} onChange={setTemperament} options={TEMPERAMENT_OPTIONS} />
    </InterventionForm>
  );
}

export function OppressionForm({ ctx }: { ctx: FateContext }) {
  const [season, setSeason] = useSeason();
  const [location, setLocation] = useState('');
  const [oppression, setOppression] = useState('');
  const state = useStateAt(ctx, season);
  const places = useMemo(() => placeOptions(state), [state]);
  const current = location === '' ? undefined : state.world.locations[location as LocId]?.oppression;
  return (
    <InterventionForm
      ctx={ctx}
      title="Set oppression"
      season={season}
      setSeason={setSeason}
      build={() =>
        location === ''
          ? 'Choose a place.'
          : { kind: 'setOppression', location: location as LocId, oppression: num(oppression) }
      }
      onApplied={() => {
        setLocation('');
        setOppression('');
      }}
    >
      <Picker label="Place" value={location} onChange={setLocation} groups={places} />
      <NumberField
        label="Oppression"
        value={oppression}
        min={0}
        max={100}
        placeholder={current === undefined ? '0–100' : `now ${String(current)}`}
        onChange={setOppression}
      />
    </InterventionForm>
  );
}
