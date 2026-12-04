// Owner: WP-SETUP (see PLAN.md §4). Three-step campaign setup (PLAN A-5): Campaign → Rules → Your role, in the
// board-12 frame and v4 tokens. Every step stays mounted (inactive ones carry `hidden`) so the DOM contract of PLAN
// §4.7 holds on every step: theatre, the draw and match settings, managed team and the `Launch campaign` submit button.
// Compact pass (docs/design/compact-pass.md): every step fits the window. Controls say what they are by their faces, the
// explanations live in `title` and for screen readers, and the team list is a wall of flags that pages only if it must.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import SaveControls from './SaveControls.jsx';
import ShareCampaign from './ShareCampaign.jsx';
import TeamMark from './TeamMark.jsx';
import ThemeToggle from './ThemeToggle.jsx';
import AdSlot from './AdSlot.jsx';
import Pager from './Pager.jsx';
import SetupMap from './SetupMap.jsx';
import { useFitWall } from '../hooks/useFit.js';
import * as setupModel from '../screens/setup/setupModel.js';
import { challengeNote } from '../screens/setup/challenge.js';
import './setup.css';

// Frozen named exports (kept for the module contract). Definitions live in the pure model module.
export const PACING_OPTIONS = setupModel.PACING_OPTIONS;
export const RESOLUTION_OPTIONS = setupModel.RESOLUTION_OPTIONS;
export const PACING_HELP = setupModel.PACING_HELP;
export const campaignPreview = setupModel.campaignPreview;
export const domesticDescription = setupModel.domesticDescription;

const {
  SETUP_STEPS, DRAW_CARDS, TARGETING_CARDS, ROLE_CARDS, UNCERTAINTY_OPTIONS, UNCERTAINTY_HELP, FINALE_OPTIONS,
  FINALE_HELP, RECRUITMENT_OPTIONS, RECRUITMENT_HELP, ROSTER_OPTIONS, ROSTER_HELP, HOME_OPTIONS, HOME_HELP, SHOW_MATCH_OPTIONS,
  showMatchesWrites, signingsOffered, homeOffered,
} = setupModel;

/** Focus inside one of these keeps Space for itself (A-8). */
const SPACE_IGNORE = 'input, select, textarea, button, summary, a[href], [role="radio"], [role="button"], [role="dialog"], [aria-modal="true"], [contenteditable]:not([contenteditable="false"])';
/** Stable default so an omitted `managerTeams` prop does not invalidate the model memo on every render. */
const NO_TEAMS = Object.freeze([]);
/** App's chosen-country map state when no country is chosen (`domesticStatus()` shape, without `onRetry`). */
const IDLE_DOMESTIC = Object.freeze({ state: 'idle', message: null });
/** App's Season state with no data sets listed or chosen (`seasonStatus()` shape, without `onRetry`). */
const IDLE_SEASON = Object.freeze({ sets: NO_TEAMS, state: 'idle', message: null, sport: null });

const SEED_HELP = 'Replays the same campaign with the same rules and choices. Leave blank for a new one.';
/** The team wall's cells: flags at 4:3, small enough to seat a world of nations; under a finger, a 44px square target. */
const WALL = { ratio: 4 / 3, gap: 6, minCell: 34, maxCell: 104, touch: { ratio: 1, minCell: 44 } };

/**
 * The sport tiles' columns: up to four share a row, up to eight split into two even rows, nine to twelve into three (nine
 * sports: three rows of three; ten to twelve: three rows of four), and more into rows of four (thirteen: four rows, the
 * last with one). Five across would squeeze "Basketball" out of its tile on a desktop's setup column.
 */
const sportColumns = count => (count <= 4 ? count : count <= 8 ? Math.ceil(count / 2) : count <= 12 ? Math.ceil(count / 3) : 4);

function focusQuietly(element) {
  element?.focus?.({ preventScroll: true });
}

function CheckMark() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d="m5 12 5 5 9-10" /></svg>
  );
}

/** Arrow keys / Home / End move a radio group's selection; the next radio's own click handler selects it. */
function moveRadio(event) {
  const steps = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, Home: 'first', End: 'last' };
  const step = steps[event.key];
  if (step == null || event.altKey || event.ctrlKey || event.metaKey) return;
  const group = event.currentTarget.closest('[role="radiogroup"]');
  const radios = group ? [...group.querySelectorAll('[role="radio"]:not(:disabled)')] : [];
  if (!radios.length) return;
  const index = radios.indexOf(event.currentTarget);
  const nextIndex = step === 'first' ? 0 : step === 'last' ? radios.length - 1 : (index + step + radios.length) % radios.length;
  event.preventDefault();
  radios[nextIndex].focus();
  if (radios[nextIndex] !== event.currentTarget) radios[nextIndex].click();
}

function Kicker({ id, title, aside }) {
  return (
    <div className="kicker setup-kicker">
      <span className="kicker__title" id={id}>{title}</span>
      {aside ? <span className="kicker__aside">{aside}</span> : null}
    </div>
  );
}

/** Board-12 option card: the whole card is the radio (M§3.4). */
function OptionCard({ idBase, card, checked, onSelect }) {
  return (
    <button type="button" role="radio" aria-checked={checked} tabIndex={checked ? 0 : -1}
      className="rule-card" data-dots={card.dotStyle} aria-labelledby={`${idBase}-title`}
      aria-describedby={card.tag ? `${idBase}-tag ${idBase}-body` : `${idBase}-body`}
      onClick={() => { if (!checked) onSelect(card.value); }} onKeyDown={moveRadio}>
      <span className="rule-card__title" id={`${idBase}-title`}>{card.title}</span>
      {card.dots ? (
        <span className="rule-dots" aria-hidden="true">
          {card.dots.map((dot, index) => <span key={index} className={`rule-dot rule-dot--${dot}`} />)}
        </span>
      ) : null}
      {card.tag ? <span className={`rule-card__tag rule-card__tag--${card.tone}`} id={`${idBase}-tag`}>{card.tag}</span> : null}
      <span className="rule-card__body" id={`${idBase}-body`}>{card.body}</span>
      <span className="setup-check" aria-hidden="true"><CheckMark /></span>
    </button>
  );
}

/** A done step's rail summary: each " · " part stays whole, so a long one ("… · Asia & Oceania") wraps at a separator. */
function RailSummary({ text }) {
  return String(text).split(' · ').map((part, index) => (
    <React.Fragment key={index}>{index ? ' · ' : null}<span className="setup-rail__part">{part}</span></React.Fragment>
  ));
}

/** A row's flag (`flagId`: Great Britain's is not its shape's id) or a club's crest, found by its id. */
function TeamRowMark({ team, width = 24 }) {
  return (
    <span className="setup-team-mark" aria-hidden="true">
      <TeamMark id={team.flagId ?? team.id} teamId={team.id} code={team.code} isClub={team.isClub} width={width} />
    </span>
  );
}

/** A team card's "Best players": up to five, strongest first, each with its position and rating; a generated one starred. */
function BestPlayers({ id, className, players }) {
  return (
    <div className={className}>
      <Kicker id={id} title="Best players" />
      <ol className="setup-players" aria-labelledby={id}>
        {players.map(player => (
          <li className="setup-player" key={`${player.name}-${player.pos}`}>
            <span className="setup-player__pos">{player.pos}</span>
            <span className="setup-player__name" title={player.gen ? 'Generated player: no source names this place' : undefined}>
              {player.name}{player.gen && <sup>*</sup>}
            </span>
            <span className="rating-box setup-player__rating" data-tier={player.tier}>{player.ratingText}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function SelectedTeam({ team, noun }) {
  return (
    <section className="setup-pick" aria-labelledby="setup-pick-name">
      <div className="setup-pick__head">
        <span className="setup-pick__flag" aria-hidden="true">
          <TeamMark id={team.flagId ?? team.id} teamId={team.id} code={team.code} isClub={team.isClub} width={48} />
        </span>
        <div className="setup-pick__id">
          <p className="setup-pick__kicker">{team.suggested ? 'Suggested' : 'Selected'} {noun}</p>
          <h3 className="setup-pick__name" id="setup-pick-name" title={team.meta}>{team.name}</h3>
        </div>
      </div>
      <dl className="setup-pick__stats">
        <div><dt>Strength</dt><dd className="num">{team.ratingText}</dd></div>
        <div><dt>Rank</dt><dd className="num">{team.rankText}</dd></div>
        <div><dt>Tier</dt><dd className="setup-pick__tier">{team.tier}</dd></div>
      </dl>
      {team.players.length ? <BestPlayers id="setup-pick-players" className="setup-pick__players" players={team.players} /> : null}
      {team.fronts ? (
        <div className="setup-pick__fronts">
          <Kicker id="setup-pick-fronts" title="Fronts" aside={team.fronts.countText} />
          {team.fronts.rows.length ? (
            <ol className="setup-fronts" aria-labelledby="setup-pick-fronts">
              {team.fronts.rows.map(front => (
                <li className="setup-front" key={front.id}>
                  <TeamRowMark team={front} width={20} />
                  <span className="setup-front__name">{front.name}</span>
                  <span className="setup-front__eff num">{front.ratingText}</span>
                  <span className="setup-front__rel" data-tone={front.tone}>{front.rel}</span>
                </li>
              ))}
            </ol>
          ) : <p className="setup-fronts__empty">{team.fronts.emptyText}</p>}
        </div>
      ) : null}
    </section>
  );
}

/**
 * Step 1's preview of the team whose land was clicked on the map (SetupMap), over the map away from the click: who it
 * is, its strength, rank and tier in the field, and its best players. A short map keeps the head and figures
 * (setup.css). × closes it, and so does Escape (the wizard's own listener, wherever focus is).
 */
function TeamPeek({ team, onClose }) {
  return (
    <section className="setup-peek" aria-labelledby="setup-peek-name">
      <div className="setup-peek__head">
        <span className="setup-peek__mark" aria-hidden="true">
          <TeamMark id={team.flagId ?? team.id} teamId={team.id} code={team.code} isClub={team.isClub} width={40} />
        </span>
        <div className="setup-peek__id">
          <p className="setup-peek__meta" title={team.meta}>{team.meta}</p>
          <h3 className="setup-peek__name" id="setup-peek-name">{team.name}</h3>
        </div>
        <button type="button" className="icon-button setup-peek__close" title="Close" onClick={onClose}>
          <Icon name="close" size={16} /><span className="sr-only">{`Close ${team.name}`}</span>
        </button>
      </div>
      <dl className="setup-peek__stats">
        <div><dt>Strength</dt><dd className="num">{team.ratingText}</dd></div>
        <div><dt>Rank</dt><dd className="num">{team.rankText}</dd></div>
        <div><dt>Tier</dt><dd className="setup-peek__tier">{team.tier}</dd></div>
      </dl>
      {team.players.length ? <BestPlayers id="setup-peek-players" className="setup-peek__players" players={team.players} /> : null}
    </section>
  );
}

function TeamShortlist({ id, title, teams }) {
  if (!teams.length) return null;
  return (
    <section className="setup-shortlist" aria-labelledby={id}>
      <Kicker id={id} title={title} />
      <ol className="setup-shortlist__rows">
        {teams.map(team => (
          <li className="setup-shortlist__row" key={team.id}>
            <TeamRowMark team={team} />
            <span className="setup-shortlist__name">{team.name}</span>
            <span className="setup-shortlist__eff num">{team.ratingText}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** The world card's caption: "Europe · 46 nations, each on its own land" (a set with no Europe maps deals its clubs out, README §The club layer). */
function theatreCaption(model, preview) {
  const teams = `${preview.teams} ${preview.teams === 1 ? model.noun : model.nouns}`;
  return `${model.scopeName} · ${teams}${model.clubLayer ? ' dealt onto the nearest free land' : ', each on its own land'}`;
}

/**
 * How many of a country's clubs play (`count`: { value, min, max }), beside the country: its top two to all of them, a
 * native select so a phone offers its own picker. The map is cut for the number chosen (src/engine/clubSplit.js); all of
 * them plays the map as built (`onCount(null)`).
 */
function ClubCount({ count, noun = 'clubs', onCount }) {
  const { value, min, max } = count;
  const options = [];
  for (let n = max; n >= min; n--) options.push(n);
  return (
    <select id="setup-club-count" className="setup-season setup-count" aria-label={`How many ${noun} play`} value={value}
      data-checked={value < max ? '' : undefined}
      onChange={event => {
        const next = Math.round(Number(event.target.value));
        if (Number.isFinite(next) && next !== value) onCount?.(next >= max ? null : Math.max(min, next));
      }}>
      {options.map(n => <option value={n} key={n}>{n === max ? `All ${max}` : `Top ${n}`}</option>)}
    </select>
  );
}

/**
 * The setup wizard. Props are App's (HEAD) setup props plus optional `onCancel` (header Cancel, only with a save) and
 * the country-campaign props: `domestic` (App's `domesticStatus()`: { state, message, onRetry, preview? }),
 * `launching` (App prepares a country campaign) and `restoring` (a saved country campaign waits for its map).
 * `theatreMap` is App's `setupMapPreview()`: a world theatre's opening board for step 1's map card (SetupMap), or null.
 * The card's `mapMode` ('political' | 'flags') is App's, set through `onMapMode`; `mapFlags` is App's
 * `setupMapFlags()` for the board on show, while the card is in Flags mode. A click on a team's land previews that team
 * of `managerTeams` over the map (TeamPeek), until a click elsewhere on the map, ×, Escape or another board.
 * `season` is App's `seasonStatus()` ({ sets, state, message, sport, onRetry }) for the earlier seasons.
 * `initialStep` (1–3) is the step it opens on: Your role (3) for "Another team" after a defeat. `suggestTeam` (default
 * true) lets a manager with no team picked launch the suggested one; "Another team" turns it off.
 * Sharing (README §Sharing a campaign): `challenge` is the link setup was filled in from ({ seed, ignored }) or null,
 * and `challengeLink` this setup's own link for step 3.
 * `sportLoad` is App's `sportStatus()`: a sport picked before its players loaded ({ id, state, message, onRetry,
 * onReload }), or null. Its card shows as picked, and the steps after the first and Launch wait for it.
 */
export default function SetupOverlay({
  setup = {}, hasSave = false, savedText = '', saveStatus, onResume, onDiscard, onPick, onStart,
  onExport, onImport, onManageSaves, onCancel, managerTeams = NO_TEAMS,
  domestic = IDLE_DOMESTIC, launching = false, restoring = false, theatreMap = null, season = IDLE_SEASON, initialStep = 1,
  suggestTeam = true, challenge = null, challengeLink = '', mapMode = 'political', onMapMode, mapFlags = null, sportLoad = null,
}) {
  const [step, setStep] = useState(() => Math.min(3, Math.max(1, Math.round(Number(initialStep)) || 1)));
  const [confirmation, setConfirmation] = useState(null);
  const headings = useRef({});
  const refocusTeam = useRef(false);
  const navigated = useRef(false);
  const keepSaveButton = useRef(null);
  const clearSaveButton = useRef(null);
  /** Where focus goes after the quick-resume confirmation opens or closes: 'keep' | 'trigger' | 'heading'. */
  const confirmationFocus = useRef(null);
  // App passes a fresh `onStart` arrow on every render; the Space listener reads the latest one through this ref.
  const startRef = useRef(onStart);
  // Likewise `onMapMode`: the memoised map card gets one stable handler that calls the latest.
  const mapModeRef = useRef(onMapMode);
  mapModeRef.current = onMapMode;
  const chooseMapMode = useCallback(mode => mapModeRef.current?.(mode), []);
  // Step 1's map preview: the team whose land was clicked, on the board it was clicked on. Another sport, layer, theatre
  // or season is another board, which closes it.
  const [peek, setPeek] = useState(null);
  const board = [setup.sport, setup.layer, setup.scope, setup.clubScope, setup.dataSet ?? ''].join('\u0000');
  const boardRef = useRef(board);
  boardRef.current = board;
  const peekId = peek?.board === board ? peek.id : null;
  const choosePeek = useCallback(id => setPeek(current => (id == null ? null
    : current?.id === id && current.board === boardRef.current ? current : { id, board: boardRef.current })), []);
  const closePeek = useCallback(() => setPeek(null), []);
  // A preview left on another board goes for good: coming back to that board shows its map alone.
  useEffect(() => { if (peek && peek.board !== board) setPeek(null); }, [peek, board]);
  // Escape closes the preview wherever focus is (a click on the map leaves it on the page), unless a dialog holds the
  // keyboard or a control used the key itself.
  const peeking = peekId != null;
  useEffect(() => {
    if (!peeking || typeof document === 'undefined') return undefined;
    function onKeyDown(event) {
      if (event.key !== 'Escape' || event.defaultPrevented || document.querySelector('[aria-modal="true"]')) return;
      event.preventDefault();
      setPeek(null);
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [peeking]);
  // App passes a fresh `domestic` object (with a fresh `onRetry`) every render: the model keys on its values only.
  const mapState = domestic?.state || 'idle';
  const mapMessage = domestic?.message || null;
  // An earlier season's country map names its strongest clubs once decoded: keyed as one string, so a fresh list of the
  // same names keeps the model.
  const mapTop = domestic?.top?.join('\u0000') || '';
  // Likewise `season`: its list and sport keep their identity until they change.
  const { sets: seasonSets = NO_TEAMS, state: seasonState = 'idle', message: seasonMessage = null, sport: seasonSport = null } = season || IDLE_SEASON;
  // Likewise `sportLoad`.
  const { id: sportLoadId = null, state: sportLoadState = 'idle', message: sportLoadMessage = null } = sportLoad || {};
  const model = useMemo(() => setupModel.buildSetupModel(setup, {
    managerTeams, domestic: { state: mapState, message: mapMessage, top: mapTop ? mapTop.split('\u0000') : null }, launching,
    season: { sets: seasonSets, state: seasonState, message: seasonMessage, sport: seasonSport }, suggest: suggestTeam,
    sportLoad: { id: sportLoadId, state: sportLoadState, message: sportLoadMessage }, peek: peekId,
  }), [setup, managerTeams, mapState, mapMessage, mapTop, launching, seasonSets, seasonState, seasonMessage, seasonSport, suggestTeam,
    sportLoadId, sportLoadState, sportLoadMessage, peekId]);
  const { rules } = model;
  // The map card is memoised: its preview changes only with the team on show.
  const peekCard = useMemo(() => (model.peek ? <TeamPeek team={model.peek} onClose={closePeek} /> : null), [model.peek, closePeek]);
  const peekShown = model.peek?.id ?? null;
  const manager = model.role === 'manager';
  /** Football clubs also offer one country's own top clubs: more than a hundred, so they are a dropdown under Europe's theatres. */
  const countries = model.domesticScopes.length > 0;
  // Europe's theatres are maps too (`model.country` is set for them), so "a country is chosen" means one from the dropdown.
  // A country cut to fewer clubs is listed by its full map (`countryScopeId`).
  const countryScope = model.countryScopeId ?? model.scopeId;
  const countryChosen = countries && model.domesticScopes.some(scope => scope.id === countryScope);
  const theatreChecked = model.scopes.some(scope => scope.id === model.scopeId);
  // The wall reads strongest first: the favourites lead, and the long shots are where a player would look for them.
  const wallTeams = useMemo(() => model.teams.slice().sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity)), [model.teams]);
  const checkedTeam = wallTeams.findIndex(team => team.id === model.managedId);
  // The wall shows the page holding the checked team, however it was picked (a click, the keyboard, a challenge link),
  // from the render that checks it or measures the wall. Step 3 is hidden while another step shows, so a step change
  // measures the wall again, in the commit that shows it.
  const wall = useFitWall(wallTeams.length, { ...WALL, focusIndex: checkedTeam, measureKey: step });
  const wallShown = Number.isFinite(wall.pageSize) ? wallTeams.slice(wall.start, wall.start + wall.pageSize) : wallTeams;

  const pick = (key, value) => onPick?.(key, value);
  function choose(key, value, current) { if (value !== current) pick(key, value); }
  function theatreRadio(scope, index) {
    const checked = scope.id === model.scopeId;
    const describedBy = scope.note ? `setup-theatre-note-${scope.id}`
      : checked && model.country ? 'setup-theatre-description' : undefined;
    return (
      <button type="button" role="radio" key={scope.id} aria-checked={checked}
        // With a country chosen from the dropdown no theatre is checked: the first still takes the group's one tab stop.
        tabIndex={checked || (!theatreChecked && index === 0) ? 0 : -1}
        className="setup-theatre" data-name={scope.label} title={scope.note || undefined}
        aria-describedby={describedBy}
        onClick={() => choose(model.scopeKey, scope.id, model.scopeId)} onKeyDown={moveRadio}>
        <span className="setup-theatre__name">{scope.label}</span>
        {/* A chosen data set's counts are unknown until it loads. */}
        <span className="setup-theatre__count sr-only">{scope.count == null ? '' : `${scope.count} ${model.nouns}`}</span>
      </button>
    );
  }
  const theatreChoices = rows => rows.map(scope => (
    <option value={scope.id} key={scope.id}>{scope.count == null ? scope.label : `${scope.label} · ${scope.count} ${model.nouns}`}</option>
  ));
  /** Arrow keys, Home, End and type-ahead walk the whole wall, across its pages, in the order it reads. */
  function teamKey(event, index) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const count = wallTeams.length;
    const steps = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    let next = null;
    if (steps[event.key]) next = (index + steps[event.key] + count) % count;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = count - 1;
    else if (event.key.length === 1 && event.key !== ' ') {
      const letter = event.key.toLowerCase();
      for (let offset = 1; offset <= count && next == null; offset += 1) {
        const candidate = (index + offset) % count;
        if (String(wallTeams[candidate].name).toLowerCase().startsWith(letter)) next = candidate;
      }
    }
    if (next == null) return;
    event.preventDefault();
    if (wallTeams[next].id === setup.managedTeamId) {
      // The team already picked: no pick and so no render follows, and a focus move left armed would fire at some later,
      // unrelated one (Opponent, a role card). Its flag takes focus now, if it is on show.
      const radio = wall.element?.querySelector('[aria-checked="true"]');
      if (radio) focusQuietly(radio);
      return;
    }
    refocusTeam.current = true;
    choose('managedTeamId', wallTeams[next].id, setup.managedTeamId);
  }

  // A keyboard pick moves focus to the new team's flag, once its page is on show.
  useEffect(() => {
    if (!refocusTeam.current) return;
    const radio = wall.element?.querySelector('[aria-checked="true"]');
    if (radio) { refocusTeam.current = false; focusQuietly(radio); }
  });
  function goTo(next) {
    const target = Math.min(3, Math.max(1, next));
    // A sport still loading is not set up yet: the steps after this one would show the sport it replaces.
    if (model.sportLoad && target !== step) return;
    navigated.current = true;
    // The discard confirmation belongs to step 1's quick-resume card; leaving the step dismisses it.
    if (target !== 1) setConfirmation(null);
    setStep(target);
  }
  /** A draw card writes its pacing and, for a one-match draw, its turn order (only the keys that change). */
  function chooseDraw(value) {
    const card = DRAW_CARDS.find(item => item.value === value);
    if (!card) return;
    choose('pacing', card.pacing, rules.pacing);
    if (card.turnOrder) choose('turnOrder', card.turnOrder, rules.stored.turnOrder);
  }
  function showMatches(mode) {
    for (const [key, value] of showMatchesWrites(mode, setup)) pick(key, value);
  }

  useEffect(() => { startRef.current = onStart; });

  // On mount, move focus into the wizard (it covers the whole app) to the step it opened on, unless a modal dialog
  // already holds it.
  useEffect(() => {
    if (typeof document === 'undefined' || document.querySelector('[aria-modal="true"]')) return;
    focusQuietly(headings.current[step]);
  }, []);

  // After a step change, move focus to that step's heading.
  useEffect(() => {
    if (!navigated.current) return;
    headings.current[step]?.focus?.();
  }, [step]);

  // Quick-resume confirmation: its trigger unmounts when it opens and its buttons unmount when it closes, so focus is
  // placed explicitly — Keep save on open, back on the trigger after Keep save, the step heading after the discard.
  useEffect(() => {
    const target = confirmationFocus.current;
    if (!target) return;
    confirmationFocus.current = null;
    const element = target === 'keep' ? keepSaveButton.current : target === 'trigger' ? clearSaveButton.current : null;
    focusQuietly(element || headings.current[1]);
  }, [confirmation, hasSave]);

  // A-8: SetupOverlay owns Space in setup. No timers; one listener, replaced only when step, launchability or the
  // confirmation change.
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    function onKeyDown(event) {
      if (event.key !== ' ' && event.code !== 'Space') return;
      if (event.defaultPrevented || event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const target = event.target;
      if (target && typeof target.closest === 'function' && target.closest(SPACE_IGNORE)) return;
      if (document.querySelector('[aria-modal="true"]')) return;
      // The visible discard confirmation waits for an explicit answer.
      if (confirmation && step === 1) return;
      if (step < 3) {
        event.preventDefault();
        goTo(step + 1);
      } else if (model.canLaunch) {
        event.preventDefault();
        startRef.current?.();
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [step, model.canLaunch, model.sportLoad, confirmation]);

  function launch(event) {
    event.preventDefault();
    if (launching) return;
    if (!model.canLaunch) { goTo(3); return; }
    onStart?.();
  }

  function askDiscard() {
    confirmationFocus.current = 'keep';
    setConfirmation('discard');
  }

  function keepSave() {
    confirmationFocus.current = 'trigger';
    setConfirmation(null);
  }

  function confirmDiscard() {
    confirmationFocus.current = 'heading';
    setConfirmation(null);
    onDiscard?.();
  }

  function stepHeading(n, id, text) {
    return (
      <h2 className="setup-title" id={id} tabIndex={-1} ref={element => { headings.current[n] = element; }}>{text}</h2>
    );
  }

  function footer(n) {
    const meta = SETUP_STEPS[n - 1];
    // Only what holds the launch back: a team to pick, a map or season still loading; on the first step, a sport loading
    // (one that failed says so under the sports).
    const note = n === 3 ? model.launchNote : n === 1 && model.sportLoad?.state === 'loading' ? model.sportLoad.note : '';
    return (
      <footer className="setup-foot">
        <p className="setup-foot__note" role={note ? 'status' : undefined}>{note}</p>
        {n > 1 ? <button type="button" className="btn-secondary setup-foot__back" onClick={() => goTo(n - 1)}>Back</button> : null}
        {n < 3 ? (
          <button type="button" className="btn-primary setup-foot__next" data-key-hint="Space" data-bar-hint={`Step ${n} of 3`}
            disabled={!!model.sportLoad} aria-busy={model.sportLoad?.state === 'loading' || undefined}
            onClick={() => goTo(n + 1)}>{meta.next}</button>
        ) : (
          <button type="submit" className="btn-primary setup-foot__next setup-launch" data-key-hint="Space" data-bar-hint="Step 3 of 3"
            disabled={!model.canLaunch} aria-busy={launching || undefined}>Launch campaign</button>
        )}
      </footer>
    );
  }

  const moreRules = (
    <details className="setup-advanced">
      <summary>
        <Icon name="chevron" size={16} />
        <span className="setup-advanced__title">More rules</span>
        <small className="setup-advanced__values" title={model.moreRules}>{model.moreRules}</small>
      </summary>
      {/* The options name themselves; what each does is the field's title, and its description for screen readers. */}
      <div className="setup-settings-fields">
        <label className="control-field" htmlFor="setup-uncertainty" title={UNCERTAINTY_HELP[model.uncertainty]}><span>Upsets</span>
          <select id="setup-uncertainty" value={model.uncertainty} onChange={event => pick('uncertainty', event.target.value)}>
            {UNCERTAINTY_OPTIONS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
          <small className="control-help sr-only">{UNCERTAINTY_HELP[model.uncertainty]}</small>
        </label>
        <label className="control-field" htmlFor="setup-finale" title={FINALE_HELP[model.finale]}><span>Final</span>
          <select id="setup-finale" value={model.finale} onChange={event => pick('finale', event.target.value)}>
            {FINALE_OPTIONS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
          <small className="control-help sr-only">{FINALE_HELP[model.finale]}</small>
        </label>
        {signingsOffered(model.sport.id) ? (
          <label className="control-field" htmlFor="setup-recruitment" title={RECRUITMENT_HELP[model.acquisitionPolicy]}><span>Computer signings</span>
            <select id="setup-recruitment" value={model.acquisitionPolicy} onChange={event => pick('acquisitionPolicy', event.target.value)}>
              {RECRUITMENT_OPTIONS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
            <small className="control-help sr-only">{RECRUITMENT_HELP[model.acquisitionPolicy]}</small>
          </label>
        ) : null}
        {homeOffered(model.sport.id) ? (
          <label className="control-field" htmlFor="setup-home-advantage" title={HOME_HELP[model.homeAdvantage]}><span>Home advantage</span>
            <select id="setup-home-advantage" value={model.homeAdvantage} onChange={event => pick('homeAdvantage', event.target.value)}>
              {HOME_OPTIONS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
            <small className="control-help sr-only">{HOME_HELP[model.homeAdvantage]}</small>
          </label>
        ) : null}
        {model.sport.id === 'basketball' ? (
          <label className="control-field" htmlFor="setup-roster-preset" title={ROSTER_HELP[model.rosterPreset]}><span>Team strengths</span>
            <select id="setup-roster-preset" value={model.rosterPreset} onChange={event => pick('rosterPreset', event.target.value)}>
              {ROSTER_OPTIONS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
            <small className="control-help sr-only">{ROSTER_HELP[model.rosterPreset]}</small>
          </label>
        ) : null}
        <label className="control-field" htmlFor="setup-seed" title={SEED_HELP}><span>Seed</span>
          <input id="setup-seed" type="number" min="1" max="4294967295" step="1" inputMode="numeric" placeholder="Random"
            value={setup.seed ?? ''} onChange={event => pick('seed', event.target.value)}
            onKeyDown={event => { if (event.key === 'Enter') event.preventDefault(); }} />
          <small className="control-help sr-only">{SEED_HELP}</small>
        </label>
      </div>
    </details>
  );

  return (
    <div className="setup-overlay" data-step={step}>
      <form className="setup-frame" onSubmit={launch} noValidate>
        <header className="setup-head">
          <span className="setup-head__wordmark">Imperialism</span>
          <span className="setup-head__rule" aria-hidden="true" />
          <h1 className="setup-head__title">New campaign</h1>
          <section className="setup-saves" aria-label="Saves">
            {/* A refused resume says why on the quick resume card, beside Resume; anything else that failed has the header's strip. */}
            <SaveControls status={saveStatus} onExport={hasSave ? onExport : undefined} onImport={onImport} onManageSaves={onManageSaves} icons
              quiet={hasSave && !!saveStatus?.refused} />
          </section>
          {onCancel ? <button type="button" className="setup-head__cancel" disabled={restoring} onClick={onCancel}>Cancel</button> : null}
          <ThemeToggle className="setup-head__theme" />
        </header>

        <div className="setup-rail">
          <nav aria-label="Setup steps">
            <ol className="setup-rail__steps">
              {SETUP_STEPS.map(item => {
                const state = item.n < step ? 'done' : item.n === step ? 'current' : 'upcoming';
                return (
                  <li key={item.id} data-state={state}>
                    <button type="button" className="setup-rail__step" data-state={state} aria-current={state === 'current' ? 'step' : undefined}
                      aria-controls={`setup-step-${item.id}`} onClick={() => goTo(item.n)}>
                      <span className="setup-rail__badge" aria-hidden="true">{state === 'done' ? <CheckMark /> : item.n}</span>
                      <span className="setup-rail__text">
                        <span className="setup-rail__title">{state === 'done' ? <span className="sr-only">Done: </span> : null}{item.title}</span>
                        {state === 'done' ? <span className="setup-rail__sub"><RailSummary text={model.stepSummaries[item.n]} /></span> : null}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>
          {/* The rail's empty foot, well below the steps; shown only on desktops tall enough to leave that gap (setup.css). */}
          <AdSlot className="setup-rail__ad" size={[200, 200]} />
        </div>

        {/* Step 1 — Campaign: the controls beside the theatre's map */}
        <section className="setup-step" id="setup-step-campaign" data-step="1" hidden={step !== 1} aria-labelledby="setup-campaign-title">
          <div className="setup-step__body">
            <div className="setup-main">
              {hasSave || challenge ? (
                <div className="setup-notices">
                  {hasSave ? (
                    <div className="setup-save">
                      {confirmation === 'discard' ? (
                        <div className="setup-confirmation" role="alert">
                          <strong className="setup-save__text">Clear quick resume?</strong>
                          <div className="setup-save__actions">
                            <button type="button" className="btn-secondary" ref={keepSaveButton} onClick={keepSave}>Keep save</button>
                            <button type="button" className="btn-link" onClick={confirmDiscard}>Clear quick resume</button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <button type="button" className="btn-secondary setup-save__resume" disabled={restoring} onClick={onResume}>Resume</button>
                          <p className="setup-save__text" title={savedText}>{savedText}</p>
                          <button type="button" className="icon-button setup-save__clear" ref={clearSaveButton} title="Clear quick resume" onClick={askDiscard}>
                            <Icon name="close" size={16} /><span className="sr-only">Clear quick resume</span>
                          </button>
                          {/* Visual only: SaveControls' status line announces it. */}
                          {saveStatus?.refused && <p className="setup-save__refused">{saveStatus.message}</p>}
                        </>
                      )}
                    </div>
                  ) : null}

                  {challenge ? (
                    <div className="setup-challenge" role="note" aria-labelledby="setup-challenge-title">
                      <strong id="setup-challenge-title">Challenge link</strong>
                      <p>{challengeNote(challenge)}</p>
                    </div>
                  ) : null}
                </div>
              ) : null}

              <div className="setup-heading">
                {stepHeading(1, 'setup-campaign-title', 'Raise a campaign')}
                <p className="setup-lede">Win a match to take all of the loser’s land and one player. Last team standing wins.</p>
              </div>

              <div className="setup-sports" role="radiogroup" aria-label="Sport"
                data-rows={Math.ceil(model.sports.length / sportColumns(model.sports.length))}
                data-cols={sportColumns(model.sports.length)}
                style={{ '--sport-cols': sportColumns(model.sports.length) }}>
                {model.sports.map(item => (
                  <div className="setup-card" data-checked={item.selected} data-busy={item.busy || undefined} key={item.id} title={item.note}>
                    <Icon name={item.id} size={22} className="setup-card__icon" />
                    <button type="button" role="radio" aria-checked={item.selected} tabIndex={item.selected ? 0 : -1}
                      className="setup-card__button" aria-describedby={`setup-sport-${item.id}-note`} aria-busy={item.busy || undefined}
                      onClick={() => choose('sport', item.id, model.sportPick)} onKeyDown={moveRadio}>{item.name}</button>
                    <span className="setup-card__note sr-only" id={`setup-sport-${item.id}-note`}>{item.note}</span>
                  </div>
                ))}
              </div>

              {/* A sport whose players would not load: Retry, or Reload, as after a deploy that renamed their files. */}
              {model.sportLoad?.state === 'error' ? (
                <div className="rule-note setup-sport__error" role="alert">
                  <Icon name="info" size={20} />
                  <p>{model.sportLoad.note}{' '}
                    <button type="button" className="btn-link rule-note__action" onClick={() => sportLoad?.onRetry?.()}>Retry</button>{' '}
                    <button type="button" className="btn-link rule-note__action" onClick={() => sportLoad?.onReload?.()}>Reload</button>
                  </p>
                </div>
              ) : null}

              <div className="setup-row">
                <div className="setup-group">
                  <span className="sr-only" id="setup-layer-label">Teams</span>
                  <div className="segmented setup-segmented" role="radiogroup" aria-labelledby="setup-layer-label"
                    aria-describedby={model.clubsOnly || model.nationsOnly ? 'setup-layer-note' : undefined}>
                    {[['nations', 'Nations'], ['clubs', 'Clubs']].map(([id, name]) => (
                      <button type="button" role="radio" key={id} aria-checked={model.layer === id} tabIndex={model.layer === id ? 0 : -1}
                        disabled={(id === 'nations' && !!model.clubsOnly) || (id === 'clubs' && !!model.nationsOnly)}
                        onClick={() => choose('layer', id, model.layer)} onKeyDown={moveRadio}>{name}</button>
                    ))}
                  </div>
                  {/* A sport with clubs only (American football) has no national teams to field. */}
                  {model.clubsOnly ? <p className="sr-only" id="setup-layer-note">{model.sport.name} is played by {model.clubsOnly} {model.clubsNoun} only.</p> : null}
                  {/* A sport with nations only (tennis: the Davis Cup's) has no clubs to field. */}
                  {model.nationsOnly ? <p className="sr-only" id="setup-layer-note">{model.sport.name} is played by nations only.</p> : null}
                </div>

                {/* The sport's seasons: the built-in one, the earlier ones built in, and any CM 01/02 set built on this
                    computer, in a native dropdown ('' is the built-in season). */}
                {model.season ? (
                  <div className="setup-group setup-group--season">
                    <span className="sr-only" id="setup-season-label">Season</span>
                    <select id="setup-season" className="setup-season" aria-labelledby="setup-season-label"
                      aria-describedby={model.season.credit ? 'setup-season-note setup-season-credit' : 'setup-season-note'}
                      title={model.season.note} value={model.season.id ?? ''} onChange={event => pick('dataSet', event.target.value || null)}>
                      {model.season.options.map(option => <option value={option.id ?? ''} key={option.key}>{option.name}</option>)}
                    </select>
                    <p className="setup-season__note sr-only" id="setup-season-note">{model.season.note}</p>
                  </div>
                ) : null}
              </div>
              {/* The chosen season's credit, as its sources ask it to be shown: on screen and whole, never only a title. */}
              {model.season?.credit ? <p className="setup-season__credit" id="setup-season-credit">{model.season.credit}</p> : null}
              {model.season?.state === 'loading' ? (
                <p className="setup-season__status setup-season__loading" role="status">{model.season.loading}</p>
              ) : null}
              {model.season?.state === 'error' ? (
                <div className="rule-note setup-season__error" role="alert">
                  <Icon name="info" size={20} />
                  <p>{model.season.message}{' '}
                    <button type="button" className="btn-link rule-note__action" onClick={() => season?.onRetry?.()}>Retry</button>
                  </p>
                </div>
              ) : null}

              <div className="setup-group setup-group--list">
                <span className="sr-only" id="setup-theatre-label">Theatre</span>
                <div className="setup-theatres" role="radiogroup" aria-labelledby="setup-theatre-label">
                  {model.scopes.map(theatreRadio)}
                </div>
                {/* The data's "*" marker ("Asia & Oceania*") resolves to the scope's own description: its row's title. */}
                {model.theatreNotes.map(scope => (
                  <p className="setup-theatres__note sr-only" id={`setup-theatre-note-${scope.id}`} key={scope.id}>{scope.note}</p>
                ))}
                {/* One country's own top clubs: more than a hundred, so a dropdown, not rows. */}
                {countries ? (
                  <div className="setup-country-row">
                    <select id="setup-country" className="setup-season setup-country" aria-label={model.domesticGroup}
                      aria-describedby={countryChosen ? 'setup-theatre-description' : undefined}
                      data-checked={countryChosen ? '' : undefined} value={countryChosen ? countryScope : ''}
                      onChange={event => { if (event.target.value) pick(model.scopeKey, event.target.value); }}>
                      <option value="">{model.domesticGroup}</option>
                      {theatreChoices(model.domesticScopes)}
                    </select>
                    {/* How many of the country's clubs play: its first that many, the map cut for them (src/engine/clubSplit.js). */}
                    {model.clubCount ? (
                      <ClubCount count={model.clubCount} noun={model.nouns} onCount={value => pick('clubCount', value)} />
                    ) : null}
                  </div>
                ) : null}
                {model.country ? (
                  <>
                    <p className="sr-only" id="setup-theatre-description">{model.countryNote}</p>
                    {model.countryState === 'loading' ? (
                      <p className="setup-domestic__status" role="status">{model.mapLoading}</p>
                    ) : null}
                    {model.countryState === 'error' ? (
                      <div className="rule-note setup-domestic__error" role="alert">
                        <Icon name="info" size={20} />
                        <p>{model.countryMessage}{' '}
                          <button type="button" className="btn-link rule-note__action" onClick={() => domestic?.onRetry?.()}>Retry</button>
                        </p>
                      </div>
                    ) : null}
                  </>
                ) : null}
                {/* Native mirror of the theatre radios: keeps `#setup-theatre` value-bound for automation (PLAN §4.7). */}
                <select id="setup-theatre" className="setup-mirror" aria-hidden="true" tabIndex={-1} value={countryScope}
                  onChange={event => pick(model.scopeKey, event.target.value)}>
                  {countries ? (
                    <>
                      <optgroup label={model.leagueGroup}>{theatreChoices(model.scopes)}</optgroup>
                      <optgroup label={model.domesticGroup}>{theatreChoices(model.domesticScopes)}</optgroup>
                    </>
                  ) : theatreChoices(model.scopes)}
                </select>
              </div>

              <div className="setup-estimate">
                <dl className="setup-stats">
                  {model.stats.map(stat => (
                    <div className={`setup-stat${stat.small ? ' setup-stat--small' : ''}`} key={stat.id} title={stat.id === 'length' ? model.estimateNote : undefined}>
                      <dt>{stat.label}</dt><dd className="num">{stat.value}</dd>
                    </div>
                  ))}
                </dl>
                <p className="sr-only" role="status">{model.status}</p>
              </div>
            </div>

            <div className="setup-side">
              {model.country ? (
                <SetupMap kind="country" preview={domestic?.preview || null} loading={model.countryState === 'loading'}
                  caption={!domestic?.preview ? `Loading the map of ${model.country.name}…`
                    : model.country.countries ? `${model.country.name} · ${model.country.clubs} clubs in ${model.country.countries} countries`
                      : `${model.country.name} · ${model.country.sections} sections, `
                        + (model.country.sections === model.country.clubs ? 'one per club' : `${model.country.clubs} clubs`)}
                  mode={mapMode} onMode={chooseMapMode} flags={mapFlags} clubs resetKey={model.scopeId}
                  peekId={peekShown} onTeam={choosePeek}>{peekCard}</SetupMap>
              ) : theatreMap ? <SetupMap kind="world" preview={theatreMap} caption={theatreCaption(model, theatreMap)}
                mode={mapMode} onMode={chooseMapMode} flags={mapFlags} clubs={model.layer === 'clubs'} resetKey={model.scopeId}
                peekId={peekShown} onTeam={choosePeek}>{peekCard}</SetupMap>
                : <div className="setup-side__empty" aria-hidden="true" />}
            </div>
          </div>
          {footer(1)}
        </section>

        {/* Step 2 — Rules of war: one draw choice, then Show matches and the collapsed More rules */}
        <section className="setup-step" id="setup-step-rules" data-step="2" hidden={step !== 2} aria-labelledby="setup-rules-title">
          <div className="setup-step__body">
            <div className="setup-main">
              <div className="setup-heading">
                {stepHeading(2, 'setup-rules-title', 'Rules of war')}
              </div>
              <div className="rule-group">
                <span className="sr-only" id="rule-draw-label">The draw</span>
                <div className="setup-card-grid" role="radiogroup" aria-labelledby="rule-draw-label">
                  {DRAW_CARDS.map(card => (
                    <OptionCard key={card.value} idBase={`rule-draw-${card.value}`} card={card}
                      checked={rules.draw === card.value} onSelect={chooseDraw} />
                  ))}
                </div>
                {/* Native mirror of the draw's pacing (PLAN §4.7 `#setup-pacing`, value-bound) for automation. */}
                <select id="setup-pacing" className="setup-mirror" aria-hidden="true" tabIndex={-1} value={rules.pacing}
                  onChange={event => pick('pacing', event.target.value)}>
                  {PACING_OPTIONS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                </select>
              </div>
            </div>

            <div className="setup-side">
              <div className="setup-group setup-playback">
                <Kicker id="setup-playback-label" title="Show matches" aside="Change any time" />
                <div className="control-field" title={model.showMatchesHelp}>
                  <select id="setup-resolution" aria-labelledby="setup-playback-label" aria-describedby="setup-resolution-help"
                    value={model.showMatches} onChange={event => showMatches(event.target.value)}>
                    {SHOW_MATCH_OPTIONS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                  </select>
                  <small className="control-help sr-only" id="setup-resolution-help">{model.showMatchesHelp}</small>
                </div>
              </div>
              {moreRules}
            </div>
          </div>
          {footer(2)}
        </section>

        {/* Step 3 — Your role: a manager also picks who chooses their opponents, and a team from the wall of flags */}
        <section className="setup-step" id="setup-step-role" data-step="3" hidden={step !== 3} aria-labelledby="setup-role-title">
          <div className="setup-step__body">
            <div className="setup-main">
              <div className="setup-heading">
                {stepHeading(3, 'setup-role-title', model.roleTitle)}
              </div>
              <div className="setup-role-row">
                <div className="setup-group setup-roles">
                  <span className="sr-only" id="setup-role-label">Your role</span>
                  <div className="setup-card-grid" role="radiogroup" aria-labelledby="setup-role-label">
                    {ROLE_CARDS.map(card => (
                      <OptionCard key={card.value} idBase={`setup-role-${card.value}`} card={card}
                        checked={model.role === card.value} onSelect={value => pick('role', value)} />
                    ))}
                  </div>
                </div>
                {manager ? (
                  <div className="setup-group setup-opponents">
                    <span className="setup-opponents__label" id="rule-target-label">Opponent</span>
                    {rules.applies ? (
                      <>
                        <div className="segmented setup-segmented" role="radiogroup" aria-labelledby="rule-target-label"
                          aria-describedby="rule-target-help" title={rules.targetingHelp}>
                          {TARGETING_CARDS.map(card => {
                            const checked = rules.targeting === card.value;
                            return (
                              <button type="button" role="radio" key={card.value} aria-checked={checked} tabIndex={checked ? 0 : -1}
                                aria-labelledby={`rule-target-${card.value}-title`}
                                onClick={() => choose('targeting', card.value, rules.targeting)} onKeyDown={moveRadio}>
                                <span id={`rule-target-${card.value}-title`}>{card.title}</span>
                              </button>
                            );
                          })}
                        </div>
                        <small className="control-help sr-only" id="rule-target-help">{rules.targetingHelp}</small>
                      </>
                    ) : (
                      <div className="rule-note" role="note" id="rule-target-none">
                        <p>{rules.note} <button type="button" className="btn-link rule-note__action" onClick={() => goTo(2)}>Change the draw</button></p>
                      </div>
                    )}
                  </div>
                ) : null}
              </div>
              {manager ? (
                <div className="setup-group setup-group--wall">
                  <span className="sr-only" id="setup-team-label">{`Your ${model.noun}, strongest first`}</span>
                  {model.teams.length ? (
                    <div className="setup-teams" role="radiogroup" aria-labelledby="setup-team-label" aria-required="true"
                      ref={wall.boxRef} style={wall.style} data-measured={wall.measured || undefined}>
                      {wallShown.map((team, position) => {
                        // The suggested team is checked until the player picks one (model.managedId).
                        const checked = team.id === model.managedId;
                        const focusable = checked || (checkedTeam < 0 && position === 0) || (checkedTeam >= 0 && !wallShown.some(item => item.id === model.managedId) && position === 0);
                        return (
                          <button type="button" role="radio" key={team.id} aria-checked={checked} tabIndex={focusable ? 0 : -1}
                            className="setup-team" data-name={team.name} title={`${team.name} · ${team.ratingText}`}
                            onClick={() => choose('managedTeamId', team.id, setup.managedTeamId)}
                            onKeyDown={event => teamKey(event, wall.start + position)}>
                            <TeamRowMark team={team} />
                            <span className="setup-team__name sr-only">{team.name}</span>
                            <span className="setup-team__eff sr-only">{team.ratingText}</span>
                          </button>
                        );
                      })}
                    </div>
                  ) : <p className="setup-empty">{model.teamsEmpty}</p>}
                  <Pager page={wall.page} pages={wall.pages} onPage={wall.setPage} label={`${model.nouns} pages`} className="setup-teams__pager" />
                  {/* Native mirror of the team radios (PLAN §4.7 `#setup-managed-team`, value-bound). */}
                  <select id="setup-managed-team" className="setup-mirror" aria-hidden="true" tabIndex={-1} value={model.managedId || ''}
                    onChange={event => pick('managedTeamId', event.target.value)}>
                    <option value="" disabled>Choose your team</option>
                    {model.teams.map(team => <option key={team.id} value={team.id}>{`${team.name} · ${team.ratingText} strength`}</option>)}
                  </select>
                </div>
              ) : null}
            </div>

            <div className="setup-side">
              {manager ? (
                model.managed ? <SelectedTeam team={model.managed} noun={model.noun} /> : (
                  <div className="setup-pick setup-pick--empty">
                    <p className="setup-pick__kicker">{`Pick a ${model.noun}`}</p>
                  </div>
                )
              ) : <TeamShortlist id="setup-favourites" title="Favourites" teams={model.favourites} />}
              {challengeLink ? (
                <section className="setup-share" aria-label="Challenge a friend" title="The link holds this setup and its seed. It opens ready to launch, and plays the same campaign.">
                  <ShareCampaign link={challengeLink} />
                </section>
              ) : null}
            </div>
          </div>
          {footer(3)}
        </section>
      </form>
    </div>
  );
}
