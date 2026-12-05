import React from 'react';
import { CONFIG } from './config.js';
import { C, V4 } from './theme.js';
import { DEPENDENCIES, NATIONS, SCOPES, buildClub, buildTeam, isEuropeanScope, makeRng, hashStr, selectLineup, squadAverage, teamEff } from './data/teams.js';
import { CLUB_SCOPES, nationTheatre, worldClubTheatreName } from './data/scopes.js';
import { CAPITALS } from './data/capitals.js';
import { teamMarkUrls } from './data/teamMarks.js';
import { WorldGeometry, drawnPaths, mergeSharedIds, projPt } from './engine/geo.js';
import { atlasOfYear, capitalsOfYear, mapEraOf } from './engine/historicMap.js';
import { requestMaps, takeMapRequests } from './mapRequests.js';
import { clearDomesticCache, domesticLands, domesticSurroundings, getLoadedDomestic, isDomesticScope, loadDomestic,
  retainDomestic } from './engine/domestic.js';
import { domesticEntry, domesticLabel, hasTheatreMaps, isCountryScope } from './data/domesticScope.js';
import { mapFileId, parseSplitId } from './engine/clubSplit.js';
import { setCrestBoard } from './engine/markPacks.js';
import { BUILT_IN_SETS, clearFootballSetCache, fieldedNations, getLoadedFootballSet, heldShapes, loadFootballSet,
  loadFootballSetIndex, retainFootballSets, seasonSport, setHasClubs, setHasLayer, setSportOf, sportOf } from './engine/footballSets.js';
import { FLAG_REGION_GAP_KM } from './engine/flagRegions.js';
import { cardOf, getSport, matchSport } from './sports/index.js';
import { loadSportData, sportDataLoaded } from './sports/sportData.js';
import { drawBlitzPairs, drawChaosPairs, empireNeighbors, seedClubs } from './engine/campaign.js';
import { clearSave, writeSave, parseCampaign, exportCampaign, inspectSave, listCampaigns, deleteCampaign,
  inspectCampaign, renameCampaign, forkCampaign, createCampaignId, detectSaveConflict, isCampaignStorageEvent,
  fitDomesticCampaign, setActiveCampaign, campaignSport, sportOfText, CHECKPOINT_KEYS } from './engine/storage.js';
import { PlaybackClock } from './engine/playbackClock.js';
import { tacticalMatchParameters, tacticalOptions, recommendedTactic, competitiveBasketballTeams } from './engine/managerStrategy.js';
import { SessionEngagement, engagementMode } from './engine/sessionEngagement.js';
import { estimateWinProbability, UNCERTAINTY_PRESETS } from './engine/odds.js';
import { createMinuteStore } from './engine/liveMinute.js';
import { EMPTY_DRAFT, entersResults, readResult, scoreText } from './engine/enteredResult.js';
import { applyUpdate, keepCampaignMarks, settleFirstBoot } from './serviceWorker.js';
import { displayRound, plainScopeName, roman, signedDelta } from './viewModels/format.js';
import { buildMasthead } from './viewModels/masthead.js';
import { skipAheadModel } from './viewModels/campaign.js';
import { countryMapPreview, suggestedTeamId, theatreMapPreview } from './screens/setup/setupModel.js';
import { challengeSport, challengeUrl, fieldedTeam, readChallenge } from './screens/setup/challenge.js';
import { buildShareCard, shareLine } from './viewModels/shareCard.js';
import { canDrawShareImage, deliverShareImage, drawShareCard } from './engine/shareImage.js';
import { politicalFill } from './data/empireColours.js';
import { flagUrl } from './data/flags.js';
import { crestUrl } from './data/crests.js';
import { SeasonYear } from './components/seasonYear.js';
import { DEFAULT_SETUP, LOG_CAP, dataSetOf, domesticIdOf, domesticMapYear, mapYearOf, offeredSetup, seasonForLayer, setClubScope } from './app/shared.js';
import * as mapM from './app/mapMethods.jsx';
import * as colM from './app/columnMethods.jsx';
import * as matchM from './app/matchMethods.jsx';
import * as squadM from './app/squadMethods.jsx';
import * as conqM from './app/conquestMethods.jsx';
import * as turnM from './app/turnMethods.jsx';
import * as ledgerM from './app/ledgerMethods.jsx';
import * as claimM from './app/claimMethods.js';
import TacticalChoice from './components/TacticalChoice.jsx';
import ManagerElimination from './components/ManagerElimination.jsx';
import CampaignStorageDialog from './components/CampaignStorageDialog.jsx';
import ExportCheckpoint from './components/ExportCheckpoint.jsx';
import UpdatePrompt from './components/UpdatePrompt.jsx';
import CommandBar, { SettingsPanel } from './components/CommandBar.jsx';
import PlaybackBar from './components/PlaybackBar.jsx';
import WorldMap from './components/WorldMap.jsx';
import MatchCard from './components/MatchCard.jsx';
import SetupOverlay from './components/SetupOverlay.jsx';
import VictoryOverlay from './components/VictoryOverlay.jsx';
import { Toast } from './components/Popups.jsx';
import { PhoneBar, PhoneTabBar, PhoneMoreSheet } from './components/PhoneChrome.jsx';
import TurnStrip from './screens/turns/TurnStrip.jsx';
import TargetPanel from './screens/turns/TargetPanel.jsx';
import ResultEntry from './screens/campaign/ResultEntry.jsx';
import { buildResultEntry } from './viewModels/resultEntry.js';
import SpectatorPanel from './screens/turns/SpectatorPanel.jsx';
import CampaignColumn from './screens/campaign/CampaignColumn.jsx';
import MapOverlays from './screens/campaign/MapOverlays.jsx';
import Ticker from './screens/campaign/Ticker.jsx';
import ConquestScreen from './screens/conquest/ConquestScreen.jsx';
import SquadScreen from './screens/squad/SquadScreen.jsx';
import MatchScreen from './screens/match/MatchScreen.jsx';
import LedgerScreen from './screens/ledger/LedgerScreen.jsx';
import ChronicleScreen from './screens/ledger/ChronicleScreen.jsx';

// Neighbouring land is drawn this far (SVG units) beyond the 960×540 frame: a
// fully zoomed-out camera shows up to ~420 units beside it on ultra-wide screens
// and ~770 above and below on a phone.
const BACKDROP_MARGIN = { x: 480, y: 800 };
const SETUP_LOAD_DELAY_MS = 120;

/** No sport's players loading (state.sportLoad, UI-only). */
const IDLE_SPORT_LOAD = Object.freeze({ id: null, state: 'idle', message: null });

/**
 * Reload the page, into a new version when one waits (as the crash screen does): a sport's players that will not load
 * after a deploy are under the new version's file names. Leaving the page writes an open campaign's checkpoint.
 */
const reloadPage = () => { if (!applyUpdate()) window.location.reload(); };

/** The page's fetch; tests and Node have only the global one. */
const pageFetch = () => (typeof window !== 'undefined' && window.fetch ? window.fetch.bind(window) : globalThis.fetch);

/** "Football · Europe"; a data set campaign names its season ("Football 2001/02 · Europe"). */
const campaignLabel = (settings, scopeName) => `${getSport(settings.sport).name}${settings.dataSeason ? ` ${settings.dataSeason}` : ''} · ${scopeName}`;

/**
 * A campaign's settings as a setup to choose from again (Try again, Another team): without the stamps its launch added
 * (startCampaign: the map's and the season's version, year and label), which describe that launch, not the choice. A
 * setup keeping them drew the old season's world for any season chosen next (mapYearOf prefers `dataYear`).
 */
const choiceOf = settings => {
  const { domesticVersion: _map, dataVersion: _set, dataYear: _year, dataSeason: _season, ...choice } = settings || {};
  return choice;
};

/** A club map's row as one of a basketball season's clubs: the season's name, code, strength and five on the map's land. */
const seasonClub = (row, club) => ({ ...row, name: club.name, code: club.code, league: club.league, str: club.str, squad: club.squad });

// Sport object → Map(nation id → its fixed-draw strength), for eliteNations. A data set's sport is a new object per
// decoded set, so its ranks go with the set.
const eliteRanks = new WeakMap();

/**
 * The Elite 32: the strongest nations, the same field whatever the seed. Generated players (a baseball nation's empty
 * slots, a short basketball five) come from the campaign's draw, so ties are ranked on each nation built with its own
 * fixed draw: without that, a new seed could leave out the team a manager plays again. Football builds draw nothing.
 * That rank depends only on the sport and the nation, so it is kept per sport object (eliteRanks): each Elite pick
 * and launch after the first sorts without building the field again.
 */
function eliteNations(all, sport) {
  let rank = eliteRanks.get(sport);
  if (!rank) eliteRanks.set(sport, rank = new Map());
  for (const team of all) {
    if (!rank.has(team.id)) rank.set(team.id, teamEff(buildTeam(team.id, makeRng(hashStr(`elite ${team.id}`)), sport)));
  }
  return all.slice().sort((a, b) => b.str - a.str || rank.get(b.id) - rank.get(a.id)).slice(0, 32);
}

/**
 * Live presentation of an outcome already decided and saved at kickoff: the events and kicks revealed so far, and
 * the draw compass's stage. A reload re-presents them from the last checkpoint with the same result.
 */
const MATCH_PROGRESS = new Set(['shown', 'ga', 'gd', 'tieShown']);
const SPIN_PROGRESS = new Set(['stage', 'ang']);
/**
 * A fast-forwarded (express) match has no ticker and no whistle: it shows its final score 18 ms (at 1×) after its
 * kickoff and its result 18 ms after that. Its reveal, `status` included, is presentation written with the result.
 */
const EXPRESS_PROGRESS = new Set([...MATCH_PROGRESS, 'status']);

/**
 * How `b` differs from `a`: null when they are the same value or objects with the same keys holding identical
 * values, 'progress' when only `progress` keys changed, else 'checkpoint'.
 */
function contentChange(a, b, progress) {
  if (a === b) return null;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return 'checkpoint';
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return 'checkpoint';
  let change = null;
  for (const key of keys) {
    if (!Object.prototype.hasOwnProperty.call(b, key)) return 'checkpoint';
    if (a[key] === b[key]) continue;
    if (!progress.has(key)) return 'checkpoint';
    change = 'progress';
  }
  return change;
}

/** Screens the masthead nav and the phone tab bar can choose (DEC D11). */
const VIEWS = ['map', 'squad', 'match', 'ledger', 'chronicle'];
/**
 * Focus targets that keep their own Space behaviour (A-8). The phone More sheet takes focus when it opens: Space
 * there scrolls the sheet instead of advancing the campaign out of sight behind it.
 */
const SPACE_IGNORE = 'input, select, textarea, summary, a, button, [contenteditable], [role=button], [role=tab], [role=radio], '
  + '[role=switch], [role=dialog], [role=menu], .more-sheet';

export default class App extends React.Component {
  state = {
    phase: 'loading',
    err: null,
    // Boot failed for a sport's players (a challenge link's): the loading screen also offers Reload.
    errReload: false,
    // A new campaign manages a team (the suggested one until the player picks), so a first campaign has decisions to
    // make. DEFAULT_SETUP keeps Spectator: it also fills settings that saves from before the role existed lack.
    setup: { ...DEFAULT_SETUP, role: 'manager' },
    settings: { ...DEFAULT_SETUP },
    teams: {},
    own: {},
    // Empty land coloured by a team without being its territory (app/claimMethods.js): land id -> team id.
    claims: {},
    aliveIds: [],
    fallen: [],
    stats: {},
    round: 0,
    matches: 0,
    log: [],
    match: null,
    spin: null,
    atk: null,
    queue: [],
    batchTotal: 0,
    autoplay: false,
    speed: 1,
    tab: 'power',
    mapMode: mapM.DEFAULT_MAP_MODE,
    selected: null,
    hoverCid: null,
    flash: {},
    confirmNew: false,
    hasSave: false,
    savedMeta: null,
    pu: null,
    toast: null,
    battles: [],
    paused: false, followedId: null, pauseFollow: false, history: [], selectedHistoryId: null,
    choice: null, series: null, seed: null, rngState: null, saveStatus: null, exportText: null, exportFilename: null,
    conquestIds: [], focusBounds: null, focusKey: 0, startedAt: null, completedAt: null,
    metrics: { leaderChanges: 0, acquisitions: [], previousLeader: null },
    managedTeamId: null, managementEnded: false, managerElimination: null, tacticalChoice: null,
    historyFilter: '', decisionLedger: [], initialSettings: null,
    campaignId: null, revision: 0, campaignName: '', storageDialog: null, storageConflict: false,
    // Saved turn-mode state (DEC D3, D8; WP-TURN adds it to campaignSnapshot and validation).
    turnQueue: [], turnIndex: 0, pendingTarget: null,
    // A match waiting for the score the player types in (scores entered by you, src/engine/enteredResult.js): saved,
    // like the tactical gate. Its typed scores (`resultDraft`, text by field) are UI-only.
    resultEntry: null, resultDraft: null,
    // UI-only state (never saved, PLAN §3.1).
    view: 'map', viewSource: 'user', squadReturn: null, tacticalPreview: false, phoneSheet: 'collapsed', setupStep: 1,
    // Step 1's map card: Political or Flags (crests for clubs), its own choice; the campaign map keeps `mapMode`.
    setupMapMode: 'political',
    // Setup suggests a team for a manager with none picked (off for "Another team"); skipAhead is "Skip to my next
    // match" while it runs: { speed, autoplay, from } to hand back, from = the match count it started at.
    setupSuggest: true, skipAhead: null,
    phoneMore: false, wholeMap: false, focusLayout: null, targetHoverId: null,
    // The setup's chosen country map, a restore waiting for its country map ({ message, status }) and a country
    // launch being prepared (UI-only: campaignSnapshot whitelists its keys, so none of these reach a save).
    domesticLoad: { id: null, state: 'idle', message: null },
    // A sport the setup picked whose players are still loading, or failed to (src/sports/sportData.js): the setup keeps
    // the sport it had until they are here, and the latest pick wins. UI-only, like the country map's.
    sportLoad: IDLE_SPORT_LOAD,
    restoring: null, launching: false,
    // The football seasons on offer (the built-in earlier ones, then any CM 01/02 sets built on this computer) and the
    // setup's chosen one loading (UI-only, like the country map's), and Retry this setup loading a season campaign's
    // set: { elimination, state: 'loading' | 'error', message }.
    footballSets: BUILT_IN_SETS, footballSetLoad: { id: null, state: 'idle', message: null }, retrySetup: null,
    // The season a Teams switch replaced, given back if the player switches straight back (pickSetup):
    // { sport, layer, from, to }, or null.
    seasonSwap: null,
    // The challenge link setup was filled in from (README §Sharing a campaign): its seed and the keys it could not use.
    challenge: null,
  };

  engagement = new SessionEngagement();
  /** Loaded country whose sections this.geo currently holds (null: the world map). */
  domesticId = null;
  /** Country whose map a pending restore is waiting for. */
  pendingDomesticId = null;
  backdrop = [];
  // Async map loads compare these so a result the player has moved on from is dropped.
  setupMapToken = 0;
  setupSetToken = 0;
  // Likewise a sport picked before its players have loaded: only the latest pick applies.
  sportToken = 0;
  flowToken = 0;
  openingSeed = Date.now() >>> 0;
  away = false;
  updateEngagement = () => this.engagement.switchMode(engagementMode(this.state,
    this.away || (typeof document !== 'undefined' && document.hidden)));
  handleVisibility = () => {
    this.updateEngagement();
    if (typeof document !== 'undefined' && document.hidden) this.flushProgress();
  };
  // The tab is closing or reloading: keep the live match where it was.
  handlePageHide = () => this.flushProgress();
  handleFocus = () => { this.away = false; this.updateEngagement(); };
  handleBlur = () => { this.away = true; this.updateEngagement(); };
  handleStorage = event => {
    // Only an open campaign can conflict. In setup the outgoing campaign's id lingers, and another tab resuming it
    // trapped the setup screen in a conflict dialog it could not close; resuming the stale copy still checks.
    if (this.state.phase !== 'playing' && this.state.phase !== 'victory') return;
    if (!isCampaignStorageEvent(event, this.state.campaignId)) return;
    const remote = detectSaveConflict(this.state);
    if (remote) this.openStorageDialog('conflict', { campaign: remote, message: 'This campaign advanced in another tab. Reload its checkpoint or keep your branch in a new slot.' });
  };

  /** Every pending simulation timeout, so a reset or unmount can cancel the war. */
  clock = new PlaybackClock();
  timers = this.clock.tasks;
  drawTimers = new Set();
  drawFrames = new Set();
  activeDrawKey = null;
  startedDrawKey = null;
  lockedDrawKey = null;
  confirmTimer = null;

  mapRef = React.createRef();
  svgRef = React.createRef();
  tipRef = React.createRef();
  coordRef = React.createRef();
  eventsRef = React.createRef();

  /** One memo cache shared by every view-model builder (keys carry the owner prefix, PLAN §0.16). */
  vmCache = new Map();
  /** The live match minute lives outside React state (DEC D7); read through `useLiveMinute`. */
  minuteStore = createMinuteStore();
  minuteToken = null;
  /** Clock tokens of the events, whistle and kicks the current match scheduled (WP-MATCH, A-12). */
  matchTasks = new Set();
  /** The speed your match was slowed from (startMatch), handed back by restoreSpeed; UI-only, never saved. */
  speedRestore = null;
  /** `?playtest` in the address: the results also show the playtest timing (docs/design/playtest.md). */
  playtest = false;
  /** The page address's query, read for a challenge once boot has the players of the sport it names. */
  search = '';
  /** The challenge in the address (screens/setup/challenge.js), applied to setup once the map is ready. */
  link = null;
  /** The sport whose players a restore waits for before it reads its campaign whole (withCampaignSport). */
  pendingSport = null;
  /** Bumped by each import: only the latest opens its dialog (importProgress). */
  importToken = 0;
  /** This page's own address without its query: what a challenge link starts with. */
  pageBase = '';
  /** A challenge link's managed team, until its theatre's teams are known (settleChallengeTeam). */
  challengeTeam = null;
  /** The results' share image: { key, file: Promise<File | null> } for the finished campaign on screen. */
  shareImage = null;

  componentDidMount() {
    try { this.playtest = new URLSearchParams(window.location.search).has('playtest'); } catch { this.playtest = false; }
    try {
      this.search = window.location.search;
      this.pageBase = `${window.location.origin}${window.location.pathname}`;
    } catch { this.search = ''; }
    window.addEventListener('storage', this.handleStorage);
    window.addEventListener('focus', this.handleFocus);
    window.addEventListener('blur', this.handleBlur);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('pagehide', this.handlePageHide);
    document.addEventListener('visibilitychange', this.handleVisibility);
    this.boot();
  }

  componentWillUnmount() {
    this.clearTimers();
    this.stopFlagWarmup();
    clearTimeout(this.confirmTimer);
    clearTimeout(this.setupLoadTimer);
    clearTimeout(this.setupSetTimer);
    clearTimeout(this.sportLoadTimer);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', this.handleStorage);
      window.removeEventListener('focus', this.handleFocus);
      window.removeEventListener('blur', this.handleBlur);
      window.removeEventListener('keydown', this.handleKeyDown);
      window.removeEventListener('pagehide', this.handlePageHide);
      document.removeEventListener('visibilitychange', this.handleVisibility);
    }
  }

  componentDidUpdate(_props, previous) {
    // The random state this commit's campaign state was drawn with: nextAction starts no turn while the generator has
    // moved past it (a turn drawn in a timer task that React has not committed yet), and persist writes it. A commit
    // that holds every draw so far (markDraw) has it in the generator. A click's sync update that React commits before
    // such a turn, on the settled match, holds an older mark and keeps the random state of the last commit that did.
    if (this.state.drawMark === this.drawMark) this.committedRng = this.rng?.getState?.();
    this.updateEngagement();
    // The crash screen exports the campaign this page plays (storage crashCheckpoint), not another tab's.
    setActiveCampaign(this.state.phase === 'playing' || this.state.phase === 'victory' ? this.state.campaignId : null);
    // The live match log shows its newest line: pinned when it is drawn anew or gains a line, not after every commit.
    // Reading its scrollHeight forced a layout on each hover and ticker update; counting its lines needs none. Instance
    // fields, never state: they describe the DOM, not the campaign. A log that has gone (the match decided, another
    // view) is let go rather than kept alive until the next match's.
    const el = this.eventsRef.current;
    if (!el) this.pinnedLog = null;
    else if (el !== this.pinnedLog || el.childElementCount !== this.pinnedLines) {
      this.pinnedLog = el;
      this.pinnedLines = el.childElementCount;
      el.scrollTop = el.scrollHeight;
    }
    // Save when the match or spin CONTENT changed. Identity alone looped: when a click's sync update (revealAll's
    // patchMatch) is queued behind a timer's not-yet-rendered default-priority update, every sync re-render rebases
    // and re-runs the updater, minting an equal-but-new match; persist's own setState is such a re-render, so an
    // identity test re-saved on every pass until React threw "Maximum update depth exceeded" (smoke, under load).
    // Revealing a match decided at kickoff, or turning the compass, is only presentation: it is written with the
    // next checkpoint, or when the page is hidden or closed (a whole save per goal, kick and compass stage was
    // most of the campaign's work).
    if (previous && this.state.phase !== 'setup' && this.state.phase !== 'loading') {
      const match = this.matchChange(previous.match, this.state.match);
      const spin = contentChange(previous.spin, this.state.spin, SPIN_PROGRESS);
      if (match === 'checkpoint' || spin === 'checkpoint') this.persist();
      else if (match || spin) this.unsavedProgress = true;
    }
    // The signing screen and the target panel hold focus while they show; confirming unmounts them.
    if (previous && ((previous.choice && !this.state.choice) || (previous.pendingTarget && !this.state.pendingTarget)
      || (previous.resultEntry && !this.state.resultEntry))) this.focusRescue = true;
    if (this.focusRescue) this.rescueFocus();
    if (this.challengeTeam != null && this.state.phase === 'setup') this.settleChallengeTeam();
    // Flags mode's first view, made ahead while the map shows another mode (mapMethods.jsx).
    this.queueFlagWarmup();
    // The crests on screen come from the pack of the club map on screen: the setup's, else the campaign's (README "Mark packs").
    const board = domesticIdOf(this.state.phase === 'setup' ? this.state.setup : this.state.settings);
    setCrestBoard(board ? mapFileId(board) : null);
  }

  /**
   * A challenge link's team stays chosen if it plays in the link's theatre. That is known once the theatre's teams
   * are: at once on the world map, after its map or season has loaded otherwise. A team it lacks is cleared, so setup
   * asks for one, and the link's note lists it. Choosing another team or theatre first settles it too.
   */
  settleChallengeTeam() {
    const setup = this.state.setup;
    if (setup.role !== 'manager' || setup.managedTeamId !== this.challengeTeam) { this.challengeTeam = null; return; }
    const map = this.domesticStatus(setup).state, season = this.seasonStatus(setup).state;
    if (!this.geo || [map, season].some(state => state === 'loading' || state === 'error')) return;
    this.challengeTeam = null;
    if (fieldedTeam(setup, this.setupTeams(setup))) return;
    this.setState(state => ({ setup: { ...state.setup, managedTeamId: '' },
      challenge: state.challenge && { ...state.challenge, ignored: [...new Set([...state.challenge.ignored, 'team'])] } }));
  }

  /**
   * After a decision screen unmounts with focus inside it, focus lands on the primary action (masthead or phone bar,
   * whichever is rendered) instead of <body>. A disabled primary (the locked draw after an attack) is retried on later
   * updates until one is enabled; any focus the user moves in the meantime cancels the rescue. DOM only, no timers.
   */
  rescueFocus() {
    if (typeof document === 'undefined' || this.state.phase !== 'playing') { this.focusRescue = false; return; }
    const active = document.activeElement;
    if (active && active !== document.body && active.isConnected) { this.focusRescue = false; return; }
    for (const button of document.querySelectorAll('[data-primary]')) {
      if (button.disabled) continue;
      button.focus?.({ preventScroll: true });
      // A primary hidden by CSS (the masthead's on phone, the phone bar's on desktop) does not take focus.
      if (document.activeElement === button) { this.focusRescue = false; return; }
    }
  }

  // ---------- timing ----------

  /** Schedule simulation work, scaled by the speed control and cancellable. */
  after(ms, fn, speed = this.state.speed || 1) {
    return this.clock.after(ms / speed, fn);
  }

  clearTimers() {
    this.clearDraw();
    this.clock.clear();
    this.matchTasks?.clear();
    this.minuteToken = null;
  }

  /** Draw work has its own owner: reset, kickoff and unmount invalidate it. */
  clearDraw() {
    this.activeDrawKey = null;
    this.startedDrawKey = null;
    this.lockedDrawKey = null;
    for (const id of this.drawFrames) cancelAnimationFrame(id);
    for (const id of this.drawTimers) this.clock.remove(id);
    this.drawFrames.clear();
    this.drawTimers.clear();
  }

  drawAfter(ms, key, fn) {
    if (this.activeDrawKey !== key) return null;
    const id = this.after(ms, () => {
      this.drawTimers.delete(id);
      if (this.activeDrawKey === key && this.state.spin?.key === key) fn();
    }, 1); // Durations are already scaled by the draw's captured speed.
    this.drawTimers.add(id);
    return id;
  }

  drawFrame(key, fn) {
    if (this.activeDrawKey !== key) return;
    const id = requestAnimationFrame(() => {
      this.drawFrames.delete(id);
      if (this.activeDrawKey === key && !this.state.paused) fn();
    });
    this.drawFrames.add(id);
  }

  // ---------- boot ----------

  async boot() {
    try {
      // Both maps are requested together: as the page's script started (mapRequests.js), or anew on Try again. The
      // 110m rules map is small and lands well before the 50m atlas (about 2 s on a slow link), so the work that needs
      // only the rules map runs while the atlas downloads: the rules geometry and its frame, the saved campaign and
      // the setup's team list are ready when it lands. Every state change still waits for the atlas, so the loading
      // screen gives way to setup in one render, as before.
      const { map, atlas: atlasRequest } = takeMapRequests() || requestMaps();
      // A challenge link's sport is set up at once, so its players load beside the maps (a new setup's, football's, come
      // with the page: src/sports/sportData.js).
      const linkSport = challengeSport(this.search), linkPlayers = sportDataLoaded(linkSport) ? null : loadSportData(linkSport);
      linkPlayers?.catch(() => { /* reported below, once the map is in */ });
      const res = await map;
      if (!res.ok) throw new Error('map fetch ' + res.status);
      // The rules atlas stays: another year's map (src/engine/historicMap.js) is decoded from it when a season needs it.
      this.rulesAtlas = await res.json();
      this.geo = new WorldGeometry(this.rulesAtlas, CAPITALS);
      // fitMap frames the same nations below and keeps this frame. Club seeding reads its paths.
      this.geo.fitTo(Object.keys(NATIONS));
      this.worldGeos = new Map([['', this.geo]]);
      this.rng = makeRng((Date.now() % 1000000007) >>> 0);
      // A retry's team list is built again, on this geometry.
      this.setupTeamsCache = null;
      if (linkPlayers) {
        try {
          await linkPlayers;
        } catch (error) {
          throw Object.assign(new Error(`${getSport(linkSport).name} could not be loaded. ${error?.message || error}`), { sportData: true });
        }
      }
      try { this.link = readChallenge(this.search); } catch { this.link = null; }
      let inspection = inspectSave();
      // A quick-resume campaign of another sport, or a damaged one's recovery copy, is read once its players are here:
      // they load while the atlas downloads.
      const savedSport = inspection.state === 'unloaded' ? inspection.sport : inspection.backupSport || null;
      const savedPlayers = savedSport ? loadSportData(savedSport) : null;
      savedPlayers?.catch(() => { /* savedInspection reports it */ });
      // The first render's team list (setupTeams is cached per setup key, and nothing changes that key before it).
      // Any failure is left for that render to meet, as before, not reported as a map that failed to load.
      try { this.setupTeams(this.link?.found ? this.link.setup : this.state.setup); } catch { /* built at render */ }
      const atlasText = await atlasRequest;
      // Display-only detail keeps targeting, club seeding and existing saves
      // on the original topology. A missing or unreadable visual atlas falls back gracefully.
      let atlas = null;
      try { atlas = JSON.parse(atlasText); } catch { /* not JSON: no atlas */ }
      // The atlas also draws a country map's neighbours: until one needs it, it waits as text (worldAtlas).
      this.atlas = null;
      this.atlasText = atlas ? atlasText : null;
      // Only the display atlas's fitted paths are ever read, so its lon/lat polygons go once projected, and it
      // measures no borders (the rules geometry's are the ones claims read).
      this.displayGeo = atlas ? new WorldGeometry(mergeSharedIds(atlas), CAPITALS, { keepPolys: false, borderLengths: false }) : null;

      if (savedPlayers) inspection = await this.savedInspection(inspection, savedPlayers);
      const saved = inspection.campaign;
      if (saved) {
        this.saved = saved;
        this.setState({
          hasSave: true,
          savedMeta: { round: saved.round, alive: saved.aliveIds.length, settings: saved.settings },
          saveStatus: { ok: true, savedAt: saved.savedAt, message: 'Saved campaign available' },
        });
      }
      if (inspection.state === 'recovery' || inspection.state === 'unavailable') {
        this.setState({ saveStatus: { ok: false, message: inspection.message },
          ...(inspection.state === 'recovery' ? { storageDialog: { mode: 'recovery', ...inspection } } : {}) });
      }
      this.fitMap(Object.keys(NATIONS));
      // A challenge link fills in setup without launching; its country map or season starts loading here.
      const link = this.link?.found ? this.link : null;
      this.setState({ phase: 'setup', ...(link ? { setup: link.setup, challenge: { seed: link.setup.seed, ignored: link.ignored } } : {}) }, () => {
        if (link) {
          this.challengeTeam = link.setup.managedTeamId || null;
          this.showSetupMap();
          this.showSetupSet();
          if (this.challengeTeam != null) this.settleChallengeTeam();
        }
        // Setup is up: a first visit's offline worker may register now (serviceWorker.js registerAfterBoot).
        settleFirstBoot();
        this.requestSeasons();
      });
    } catch (e) {
      settleFirstBoot();
      // A sport's players that will not load may be under a newer deploy's file names: Reload fetches the page again.
      this.setState({ err: `${e?.sportData ? 'GAME DATA' : 'MAP DATA'} FAILED TO LOAD — ${String((e && e.message) || e)}`, errReload: !!e?.sportData });
    }
  }

  /**
   * Boot's quick-resume inspection (storage inspectSave) once the players it waits for (`players`, a promise) are here:
   * the pointer read whole, or a damaged pointer's recovery copy that can now be read. Players that will not load leave
   * nothing to resume here; a campaign keeps its slot in Saved campaigns.
   */
  async savedInspection(inspection, players) {
    const unloaded = inspection.state === 'unloaded', sport = unloaded ? inspection.sport : inspection.backupSport;
    try {
      await players;
    } catch (error) {
      const failed = `The ${getSport(sport).name} players could not be loaded: reload the page to try again. ${error?.message || error}`;
      return unloaded ? { state: 'unavailable', campaign: null, message: `Your saved campaign could not be opened. ${failed}` }
        : { ...inspection, backupSport: null, message: `${inspection.message} ${failed}` };
    }
    return unloaded ? inspection.read() : inspectSave();
  }

  /**
   * The read-only view the campaign rules operate on. A country map adds the
   * neighbouring land as obstacles (never territory) and lets routes aim across
   * shared borders, and a map with empty land says so (openLand: a route between
   * territories may cross it, not only sea); the world board is unchanged.
   */
  board(state = this.state) {
    const routingPaths = this.displayGeo ? drawnPaths(this.displayGeo.paths, this.geo.countries) : this.geo.paths;
    const board = { geo: this.geo, routingPaths, own: state.own, aliveIds: state.aliveIds };
    const domestic = this.domesticMap();
    return domestic ? { ...board, obstacles: this.surroundings(domestic).obstacles, borderRoutes: true, ...(domestic.empty ? { openLand: true } : {}) } : board;
  }

  /**
   * Neighbouring land of a country map, built once per map and fit (and freed with the map), on the world map of the
   * year the map was drawn on (an earlier season's Ukraine holds Crimea: src/engine/historicMap.js).
   */
  surroundings(domestic) {
    return domesticSurroundings(atlasOfYear(this.worldAtlas(), domesticMapYear(domestic?.meta)), domestic, BACKDROP_MARGIN);
  }

  // Claimed land (app/claimMethods.js): empty land a team colours without holding it.
  claimLand(...args) { return claimM.claimLand.apply(this, args); }

  openingClaims(...args) { return claimM.openingClaims.apply(this, args); }

  matchCrossings(...args) { return claimM.matchCrossings.apply(this, args); }

  conquestClaims(...args) { return claimM.conquestClaims.apply(this, args); }

  /**
   * The 50m atlas with merged ids, parsed from its text the first time it is needed and then kept, never parsed
   * twice: surroundings are cached against this object. A session on world maps only never holds it parsed.
   */
  worldAtlas() {
    if (!this.atlas && this.atlasText) {
      this.atlas = mergeSharedIds(JSON.parse(this.atlasText));
      this.atlasText = null;
    }
    return this.atlas;
  }

  /**
   * Keep the maps in use decoded: the one on screen and the one a restore waits for. A few others stay for browsing
   * the setup screen; `retainMaps(0)` drops them once, when a campaign takes over (they load again if picked later).
   */
  retainMaps(spare) {
    retainDomestic([this.domesticId, this.pendingDomesticId], spare);
  }

  /** Lon/lat on the current chart's unfitted plane (duck-typed test atlases have no project). */
  planePoint(lon, lat) {
    return this.geo.project ? this.geo.project(lon, lat) : projPt(lon, lat);
  }

  /** The loaded country this.geo is showing, or null on the world map. */
  domesticMap() {
    return this.domesticId ? getLoadedDomestic(this.domesticId) : null;
  }

  /**
   * What the country map on screen draws (engine/lands.js): each club's starting sections as one land, so no line runs
   * between them. Null on a world map.
   */
  drawnLands() {
    const domestic = this.domesticMap();
    return domestic?.geo && domestic.geo === this.geo ? domesticLands(domestic) : null;
  }

  loadCountry(id) {
    return loadDomestic(id, { baseUrl: import.meta.env.BASE_URL, fetch: pageFetch() });
  }

  loadSet(id) {
    return loadFootballSet(id, { baseUrl: import.meta.env.BASE_URL, fetch: pageFetch() });
  }

  /**
   * The world map's rules geometry as it stood in `year` (src/engine/historicMap.js; null for today's): boot decodes
   * today's, and another era's is decoded from the rules atlas the first time a setup or campaign of that year needs
   * it, fitted on every nation as boot fits today's, and kept. A geometry given without its atlas (a test's) is the
   * only world there is.
   */
  worldGeometry(year = null) {
    const today = this.worldGeos?.get('') ?? (this.domesticId ? this.worldGeo : this.geo);
    const era = this.rulesAtlas ? mapEraOf(this.rulesAtlas, year) : '';
    if (!era) return today;
    if (!this.worldGeos.has(era)) {
      const geo = new WorldGeometry(atlasOfYear(this.rulesAtlas, year), capitalsOfYear(this.rulesAtlas, year));
      geo.fitTo(Object.keys(NATIONS));
      this.worldGeos.set(era, geo);
    }
    return this.worldGeos.get(era);
  }

  /**
   * Rules and display run on one geometry: the world (id null) as it stood in `year` (null for today's map), or a
   * loaded country's sections. Sections are their own routing paths, so there is no display atlas. Each year's world
   * rules geometry is kept for the way back (setup reads it while a country is shown); its display atlas is not, as
   * fitMap redraws it on return anyway: it is built again from the atlas, as boot does.
   */
  useGeometry(id, year = null) {
    const shown = this.geo;
    if (id) {
      const loaded = getLoadedDomestic(id);
      if (!loaded) throw new Error(`The map for country ${id} has not loaded.`);
      if (!this.domesticId) this.worldGeo = this.geo;
      this.geo = loaded.geo;
      this.displayGeo = null;
      this.domesticId = id;
    } else {
      const world = this.worldGeometry(year);
      if (this.domesticId || world !== this.geo) {
        const atlas = this.worldAtlas();
        this.geo = world;
        this.displayGeo = atlas ? new WorldGeometry(atlasOfYear(atlas, year), capitalsOfYear(atlas, year),
          { keepPolys: false, borderLengths: false }) : null;
        this.domesticId = null;
        this.backdrop = [];
      }
    }
    // A memoised view model keeps its inputs, the map's geometry among them, until it is next built (some never are on
    // the new map): drop them all, so the map left behind and its display atlas can go.
    if (this.geo !== shown) this.vmCache.clear();
    this.retainMaps();
  }

  /**
   * Reframe the map on a set of nations. Bumping the key drops any zoom and pan
   * the player had applied, which would otherwise point at the old theatre.
   * A country map always frames all of its sections, so its camera and backdrop
   * never depend on who holds what.
   */
  fitMap(ids, settings) {
    const domestic = this.domesticMap();
    // Launching the country the setup screen already frames keeps its paths,
    // label geometry and backdrop, and so every cache built on them; only the
    // camera resets.
    if (domestic && this.fittedDomestic === domestic && this.geo === domestic.geo) {
      this.viewResetKey = (this.viewResetKey || 0) + 1;
      return;
    }
    this.fittedDomestic = domestic;
    // decodeDomestic fits a country on all its sections, the only frame a country map takes: keep its paths. A world
    // frame fitTo already holds keeps its paths too.
    if (!domestic || !this.geo.fit) this.geo.fitTo(domestic ? Object.keys(domestic.sectionNames) : ids);
    const display = this.displayGeo;
    if (display) {
      // Drawn again only in a new fit (pathsFit: the fit its paths were drawn in, written only here).
      const { s, tx, ty } = this.geo.fit, drawnIn = display.pathsFit;
      if (!drawnIn || drawnIn.s !== s || drawnIn.tx !== tx || drawnIn.ty !== ty) {
        display.paths = display.buildPaths(s, tx, ty);
        display.pathsFit = { s, tx, ty };
      }
    }
    // Stable display-only geometry lets the label engine cache shape work
    // through ticker updates, hover, selection and camera movements. The same
    // drawn paths on the same map (a refit on the frame it holds) keep it, and the
    // flag index and banners built on it.
    const drawnFrom = { base: this.geo.paths, display: display?.paths ?? null, domestic };
    const last = this.drawnFrom;
    if (!last || last.base !== drawnFrom.base || last.display !== drawnFrom.display || last.domestic !== drawnFrom.domestic) {
      this.drawnFrom = drawnFrom;
      // A country map is drawn as its lands: a club's starting sections as one piece, so its borders, labels and banners
      // never draw a line between them.
      const lands = this.drawnLands();
      this.labelGeometry = lands ? lands.map(land => ({ id: land.id, rings: land.rings }))
        : this.geo.countries.map(country => ({
          id: country.id,
          rings: (this.displayGeo?.paths[country.id] || this.geo.paths[country.id]).labelRings,
        }));
      this.flagLayoutCache = null;
      // Flags mode: one banner (or club crest) per owner's land, joining pieces that lie close together. Its index is
      // built from this source in quiet moments while the campaign map shows another mode (the Flags warm-up,
      // mapMethods.jsx), or by the first Flags view if that comes first; never within the fit itself.
      this.flagComponents = null;
      this.flagIndexBuild = null;
      this.flagRegionSource = { geometry: this.labelGeometry, maxGap: FLAG_REGION_GAP_KM / this.geo.kmPerUnit };
    }
    this.viewFocus = null;
    if (domestic) {
      // Setup shows no flags on a country map (its clubs carry crests, not flags). The opening camera leaves out far outliers.
      this.setupFlagOwnership = {};
      this.backdrop = this.domesticBackdrop(domestic);
      this.viewFocus = this.geo.focusView(domestic.focus);
      this.viewResetKey = (this.viewResetKey || 0) + 1;
      return;
    }
    this.backdrop = [];
    this.setupFlagOwnership = Object.fromEntries(this.geo.countries
      .filter(country => NATIONS[country.id] || DEPENDENCIES[country.id])
      .map(country => [country.id, country.id]));
    // Russia and overseas islands remain playable, but the European opening
    // camera should show the continent. Zooming out always restores all land.
    if (isEuropeanScope(settings?.scope) && settings.layer !== 'clubs') this.viewFocus = this.europeFocus();
    // Every other campaign opens as its setup card framed it (setupMapPreview): on each starting territory's main painted
    // shape. The fit spans the raw rings, so an island cut by the date line (Fiji's Vanua Levu) stretched Asia &
    // Oceania's opening camera over the whole world. Zooming out still shows all land.
    else if (settings) this.viewFocus = this.mainlandFocus(ids);
    this.viewResetKey = (this.viewResetKey || 0) + 1;
  }

  /**
   * The box of `ids`' main painted shapes in the current fit, padded as the setup card frames a theatre (setupModel.js
   * theatreMapPreview: each territory's largest painted polygon, the display atlas's where it has one), or null.
   */
  mainlandFocus(ids) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const id of ids) {
      const box = (this.displayGeo?.paths[id] || this.geo.paths[id])?.bbox;
      if (!box) continue;
      x0 = Math.min(x0, box.x); y0 = Math.min(y0, box.y); x1 = Math.max(x1, box.x + box.w); y1 = Math.max(y1, box.y + box.h);
    }
    if (!(Number.isFinite(x0) && x1 > x0 && y1 > y0)) return null;
    const pad = Math.max(x1 - x0, y1 - y0) * .04;
    return { x: x0 - pad, y: y0 - pad, w: x1 - x0 + pad * 2, h: y1 - y0 + pad * 2 };
  }

  /** The continent box the European opening camera frames, in the world chart's current fit. */
  europeFocus() {
    const { s, tx, ty } = this.geo.fit;
    const points = [[-15, 34], [44, 34], [-15, 71], [44, 71]].map(([lon, lat]) => {
      const [x, y] = this.planePoint(lon, lat);
      return [x * s + tx, y * s + ty];
    });
    const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
    return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  }

  /**
   * Neighbouring land beneath a country map, in its projection and fit. It is
   * drawn and blocks routes, but is never territory, labels or adjacency. The
   * host's own world shape is drawn only where the sections cover part of it
   * (England keeps its own shape beneath).
   */
  domesticBackdrop(domestic) {
    return this.surroundings(domestic).shapes;
  }

  /**
   * Show the chosen theatre on the setup map: the world, or a country's sections
   * in their clubs' colours. A country that has not loaded yet loads here while
   * the map stays as it was (the wizard hides it, so a country shown before is not
   * swapped for a world refit in between; a failed load ends on the world); a result
   * the player has since moved away from is ignored. `refit` reframes even when the
   * geometry does not change.
   */
  showSetupMap(setup = this.state.setup, refit = false) {
    const id = domesticIdOf(setup), token = ++this.setupMapToken, year = mapYearOf(setup);
    const loaded = id ? getLoadedDomestic(id) : null;
    const shown = loaded ? id : id && this.domesticId ? this.domesticId : null;
    // The world as it stood in the chosen season (East Germany on it up to 1990).
    if (refit || shown !== this.domesticId || (!shown && this.worldGeometry(year) !== this.geo)) {
      this.useGeometry(shown, year);
      this.fitMap(Object.keys(NATIONS));
    }
    const domesticLoad = { id, state: !id ? 'idle' : loaded ? 'ready' : 'loading', message: null };
    const previous = this.state.domesticLoad;
    if (refit || previous?.id !== id || previous?.state !== domesticLoad.state) this.setState({ domesticLoad });
    clearTimeout(this.setupLoadTimer);
    if (!id || loaded) return;
    const current = () => token === this.setupMapToken && this.state.phase === 'setup';
    // Arrow keys on the Theatre list step through countries: fetch and decode
    // only the one the player stays on.
    this.setupLoadTimer = setTimeout(() => current() && this.loadCountry(id).then(() => { if (current()) this.showSetupMap(); }, error => {
      if (!current()) return;
      if (this.domesticId) {
        this.useGeometry(null, year);
        this.fitMap(Object.keys(NATIONS));
      }
      const name = domesticEntry(setup.clubScope)?.name || 'this country';
      this.setState({ domesticLoad: { id, state: 'error', message: `The map of ${name} could not be loaded. ${error.message || error}` } });
    }), SETUP_LOAD_DELAY_MS);
  }

  retryDomestic() {
    const id = domesticIdOf(this.state.setup);
    if (!id) return;
    clearDomesticCache(id);
    this.showSetupMap();
  }

  /**
   * What the setup screen shows for its chosen country: idle, loading, ready or error. Once the country is on the
   * (inert) map behind the wizard, `preview` is its static step-1 card data (UI-10.6). Render-safe: no setState.
   */
  domesticStatus(setup = this.state.setup) {
    const id = domesticIdOf(setup), load = this.state.domesticLoad;
    const loaded = id ? getLoadedDomestic(id) : null;
    const state = !id ? 'idle' : loaded ? 'ready' : load?.id === id ? load.state : 'loading';
    const preview = loaded && this.fittedDomestic === loaded && this.geo === loaded.geo
      ? countryMapPreview(loaded, this.backdrop) : null;
    // An earlier season's country map names its own three strongest clubs once decoded (its index carries no names).
    const top = loaded ? loaded.clubs.slice().sort((a, b) => b.str - a.str || a.name.localeCompare(b.name)).slice(0, 3).map(club => club.name) : null;
    return { state, message: state === 'error' ? load.message : null, preview, top, onRetry: () => this.retryDomestic() };
  }

  /**
   * Football setups offer the built-in earlier seasons and any CM 01/02 sets built on this computer
   * (docs/design/football-years.md). The local index is read once, in the background; without one the built-in
   * seasons stand alone. Resolves when the read is done.
   */
  requestSeasons() {
    if (getSport(this.state.setup.sport).id !== 'football') return null;
    this.seasonIndex ||= loadFootballSetIndex({ baseUrl: import.meta.env.BASE_URL, fetch: pageFetch() })
      .then(sets => { if (sets !== this.state.footballSets) this.setState({ footballSets: sets }); });
    return this.seasonIndex;
  }

  /** A season's name for messages: its years, as the Season choice names it ("1979/80"), else its listed label, else its id. */
  setName(id) {
    const set = this.state.footballSets.find(item => item.id === id), meta = getLoadedFootballSet(id)?.meta;
    return set?.season || meta?.season || set?.label || meta?.label || id;
  }

  /**
   * Load the setup's chosen data set (loading, then ready or error), as the setup loads a country map. A failed load
   * stays failed until Retry, and a result the player has since moved away from is ignored.
   */
  showSetupSet(setup = this.state.setup, retry = false) {
    const id = dataSetOf(setup), loaded = id ? getLoadedFootballSet(id) : null, previous = this.state.footballSetLoad;
    const token = ++this.setupSetToken;
    retainFootballSets([id]);
    clearTimeout(this.setupSetTimer);
    if (id && !loaded && !retry && previous?.id === id && previous.state === 'error') return;
    const footballSetLoad = { id, state: !id ? 'idle' : loaded ? 'ready' : 'loading', message: null };
    if (previous?.id !== id || previous.state !== footballSetLoad.state) this.setState({ footballSetLoad });
    if (!id || loaded) return;
    const current = () => token === this.setupSetToken && this.state.phase === 'setup';
    // Arrow keys on the Season list step through the sets, as on the Theatre list: fetch and decode only the one the
    // player stays on.
    this.setupSetTimer = setTimeout(() => current() && this.loadSet(id).then(() => {
      if (!current()) return;
      this.setState(state => {
        const clubScope = setClubScope(state.setup);
        // The clubs' map follows the season; only a club field changes with it, so a nations manager keeps the team.
        const field = state.setup.layer === 'clubs' ? { managedTeamId: '' } : {};
        return { footballSetLoad: { id, state: 'ready', message: null },
          ...(clubScope !== state.setup.clubScope ? { setup: { ...state.setup, clubScope, ...field } } : {}) };
      });
    }, error => {
      if (current()) this.setState({ footballSetLoad: { id, state: 'error', message: `The ${this.setName(id)} season could not be loaded. ${error.message || error}` } });
    }), SETUP_LOAD_DELAY_MS);
  }

  retrySet() {
    const id = dataSetOf(this.state.setup);
    if (!id) return;
    clearFootballSetCache(id);
    this.showSetupSet(this.state.setup, true);
  }

  /**
   * What the setup's Season choice shows: the listed data sets, and the chosen one's state (idle, loading, ready or
   * error) with its season-bound sport once loaded. Render-safe: no setState.
   */
  seasonStatus(setup = this.state.setup) {
    const id = dataSetOf(setup), load = this.state.footballSetLoad;
    const loaded = id ? getLoadedFootballSet(id) : null;
    const failed = !loaded && load?.id === id && load.state === 'error';
    return { sets: this.state.footballSets, state: !id ? 'idle' : loaded ? 'ready' : failed ? 'error' : 'loading',
      message: failed ? load.message : null, sport: loaded ? seasonSport(loaded) : null, onRetry: () => this.retrySet() };
  }

  /** Display name of a territory: a country map's section, else a nation or dependency. */
  territoryName(cid) {
    return this.domesticMap()?.sectionNames[cid] || NATIONS[cid]?.[0] || DEPENDENCIES[cid]?.name || cid;
  }

  /** The theatre's display name. The data's trailing "*" footnote marker ("Asia & Oceania*") is a setup-only device. */
  scopeName(settings = this.state.settings) {
    if (domesticIdOf(settings)) return domesticLabel(settings.clubScope);
    if (settings?.layer === 'clubs') return plainScopeName(worldClubTheatreName(settings));
    return plainScopeName(SCOPES.find(x => x.id === settings?.scope)?.name || 'World War');
  }

  /** Quick-resume progress: "12 nations remaining", or "Campaign complete" once one team holds the map. */
  savedProgress(meta) {
    const alive = Number(meta?.alive) || 0;
    if (alive <= 1) return 'Campaign complete';
    return `${alive} ${meta.settings?.layer === 'clubs' ? 'clubs' : 'nations'} remaining`;
  }

  // ---------- campaign lifecycle ----------

  /**
   * The saved state as persist would write it, minus what persist stamps on (the revision, the engagement clock),
   * for an identity comparison with the last checkpoint.
   */
  checkpointSource(rngState) {
    const st = this.state;
    const { engagement: _clock, ...metrics } = st.metrics || {};
    return { ...Object.fromEntries(CHECKPOINT_KEYS.map(key => [key, st[key]])), rngState, revision: null, metrics: null,
      ...Object.fromEntries(Object.entries(metrics).map(([key, value]) => [`metrics.${key}`, value])), phase: st.phase === 'victory' };
  }

  /**
   * Called once a draw or a match has taken samples from the campaign's generator (this.rng), in the task that queues
   * the state they decide. React commits this mark in the same render as that state (one task, one lane), so
   * componentDidUpdate can tell a commit that holds the draw from a click's commit React rebased before it.
   */
  markDraw() {
    this.drawMark = (this.drawMark || 0) + 1;
    this.setState({ drawMark: this.drawMark });
  }

  /**
   * The random state the committed campaign state was drawn with: what a checkpoint or an export of this.state holds.
   * Between a timer task that draws (a turn, a locked compass's kickoff) and React's commit of what it drew, the
   * generator has moved past this.state. A write then (a page hidden or closed, a click that saves) holding the spent
   * state would resume to another turn or match than the seed played.
   */
  committedRngState() {
    return this.committedRng ?? this.rng?.getState?.() ?? this.state.rngState;
  }

  persist() {
    if (!Object.keys(this.state.teams).length || this.saving || this.state.storageConflict) return;
    const rngState = this.committedRngState();
    // Unchanged since the last checkpoint (a decision both changes the match and saves in its callback): no write.
    const source = this.checkpointSource(rngState), last = this.lastCheckpoint;
    if (last && this.saved?.campaignId === this.state.campaignId && Object.keys(source).length === Object.keys(last).length
        && Object.keys(source).every(key => source[key] === last[key])) {
      this.unsavedProgress = false;
      return;
    }
    this.saving = true;
    const snapshot = { ...this.state, rngState,
      ...(this.saved?.campaignId === this.state.campaignId ? { revision: this.saved.revision } : {}),
      metrics: { ...this.state.metrics, engagement: this.engagement.snapshot() } };
    const saveStatus = writeSave(snapshot);
    this.saving = false;
    this.unsavedProgress = false;
    this.lastCheckpoint = saveStatus.ok ? { ...source, campaignId: saveStatus.campaignId, campaignName: saveStatus.campaignName } : null;
    if (saveStatus.conflict) {
      this.setState({ saveStatus }, () => this.openStorageDialog('conflict', { campaign: saveStatus.conflict,
        message: 'A newer checkpoint exists in another tab. Choose which branch to continue.' }));
      return;
    }
    this.saved = { ...snapshot, ...(saveStatus.ok ? { campaignId: saveStatus.campaignId, revision: saveStatus.revision, campaignName: saveStatus.campaignName } : {}) };
    this.setState({ rngState, saveStatus, hasSave: true,
      metrics: snapshot.metrics,
      ...(saveStatus.ok ? { campaignId: saveStatus.campaignId, revision: saveStatus.revision, campaignName: saveStatus.campaignName } : {}),
      savedMeta: { round: snapshot.round, alive: snapshot.aliveIds.length, settings: snapshot.settings } });
  }

  /** Write live presentation no checkpoint has saved yet (the page is hidden or closing). */
  flushProgress() {
    if (!this.unsavedProgress || (this.state.phase !== 'playing' && this.state.phase !== 'victory')) return;
    this.persist();
  }

  /**
   * How a commit changed the match, for the autosave (componentDidUpdate): 'checkpoint', 'progress' or null. A
   * fast-forwarded (express) match's reveal is presentation, and so is its kickoff when the last checkpoint already
   * decides it (expressKickoffReplays): such a match is written once, with its result.
   */
  matchChange(previous, match) {
    if (!match?.express || match.applied) return contentChange(previous, match, MATCH_PROGRESS);
    if (previous?.allEv === match.allEv) return contentChange(previous, match, EXPRESS_PROGRESS);
    return this.expressKickoffReplays(previous) ? 'progress' : 'checkpoint';
  }

  /**
   * Whether resuming the last checkpoint would draw and simulate this fast-forwarded kickoff again, so that writing it
   * can wait for its result. The draw and the simulation take the same samples from the same random state, and
   * presentation takes none (DEC D1), so that checkpoint must be this campaign's, hold the settled match this kickoff
   * follows, and hold the random state this turn started from (nextAction's turnFrom), the kickoff's samples taken
   * since; a batch's first match commits with its draw (startBatch), so it follows the last result as a duel's turn
   * does. Kickoffs that fail this stay checkpoints: the draw a resume kicks off (restoreCampaign saves after it), and
   * one whose turn started from another random state than that checkpoint. A write between a turn's timer task and
   * React's commit (a Chronicle pick) holds the settled match with the random state the turn started from
   * (committedRngState): that kickoff can wait.
   */
  expressKickoffReplays(previous) {
    const last = this.lastCheckpoint;
    return !!previous?.applied && !!last && last.match === previous && last.campaignId === this.state.campaignId
      && last.rngState === this.turnFrom && last.rngState !== (this.rng?.getState?.() ?? this.state.rngState);
  }

  /**
   * A choice on Rugby's card that is the other sport's (src/sports/index.js `cardOf`): the NRL's map while union is set
   * up, union's European clubs while rugby league is, or Nations from rugby league, whose nations are union's. It changes
   * sport, with that choice: { sport, then }. Null for any other choice.
   */
  cardPick(key, value) {
    const sport = getSport(this.state.setup.sport);
    if (key === 'layer' && value === 'nations' && sport.clubsOnly && sport.card) return { sport: sport.card, then: { layer: 'nations' } };
    const owner = key === 'clubScope' ? domesticEntry(value)?.sport : null;
    return owner && owner !== sport.id && getSport(owner).id === owner && cardOf(owner) === cardOf(sport.id)
      ? { sport: owner, then: { layer: 'clubs', clubScope: value } } : null;
  }

  /**
   * A setup choice: `key` set to `value`. A sport's (`key` 'sport') may bring others with it (`then`: Rugby's card
   * changing sport for a theatre or Teams choice, `cardPick`), set once its players are here.
   */
  pickSetup(key, value, then = null) {
    const card = this.cardPick(key, value);
    if (card) return this.pickSetup('sport', card.sport, card.then);
    // Any other choice on a card whose other sport is still loading (Rugby's NRL while union is set up, or union's while
    // rugby league is) is the latest pick: the pending one must not overwrite it once its players are here.
    const pending = this.state.sportLoad.id;
    if (key !== 'sport' && pending != null && cardOf(pending) === cardOf(getSport(this.state.setup.sport).id)) this.dropSportPick();
    if (key === 'sport' && !this.pickSport(getSport(value).id, then)) return;
    this.setState(state => {
      // The Season choice lists the seasons that field the teams chosen (nations or clubs), so a season never changes
      // them: one without them is not on offer.
      const sportBefore = getSport(state.setup.sport);
      const layerBefore = sportBefore.clubsOnly ? 'clubs' : sportBefore.nationsOnly ? 'nations' : state.setup.layer;
      if (key === 'dataSet' && value != null && setSportOf(value) === sportBefore.id && !setHasLayer(value, layerBefore)) return null;
      const setup = { ...state.setup, [key]: value, ...(key === 'sport' ? then : null) };
      // A Teams switch undone straight away gets back the season it replaced; choosing a season or a sport forgets it.
      let seasonSwap = key === 'dataSet' || key === 'sport' ? null : state.seasonSwap;
      const domestic = isDomesticScope(setup.clubScope), country = isCountryScope(setup.clubScope);
      if (key === 'preset') {
        setup.scope = value === 'short' ? 'elite' : value === 'world' ? 'world' : 'UEFA';
        // A chosen country is its own theatre; a session length does not replace it. setClubScope below finds the map.
        if (!country) setup.clubScope = value === 'short' ? 'elite' : value === 'world' ? 'all'
          : CLUB_SCOPES(sportOf(setup) || getSport(setup.sport))[2]?.id || 'all';
      } else if (['scope', 'clubScope', 'clubCount'].includes(key)) setup.preset = 'custom';
      // A map is its own sport's (a country's is football's). A sport whose clubs choose between maps finds its own for
      // the theatre in setClubScope below (football's Elite 32 becomes women's football's); another sport's clubs start
      // from every club (basketball's then take the NBA's map, also in setClubScope).
      if (key === 'sport' && (domestic ? !hasTheatreMaps(getSport(value).id) && (domesticEntry(setup.clubScope)?.sport ?? 'football') !== getSport(value).id
        : !CLUB_SCOPES(getSport(value)).some(s => s.id === setup.clubScope))) setup.clubScope = 'all';
      // A data set plays in its own sport.
      if (setup.dataSet != null && setSportOf(setup.dataSet) !== getSport(setup.sport).id) setup.dataSet = null;
      // Choosing nations or clubs keeps the season if it fields them, else takes the nearest season that does (an NBA
      // season's clubs, choosing nations, take the built-in season; FIFA 05's nations, choosing clubs, 2003/04's). Choosing
      // back before choosing another season gets the season back.
      if (key === 'layer' && value !== layerBefore) {
        const sportId = getSport(setup.sport).id, swap = state.seasonSwap;
        if (swap && swap.sport === sportId && swap.layer === value && swap.to === setup.dataSet && setHasLayer(swap.from, value)) {
          setup.dataSet = swap.from;
          seasonSwap = null;
        } else {
          const season = seasonForLayer(setup, value, state.footballSets);
          seasonSwap = season !== setup.dataSet ? { sport: sportId, layer: layerBefore, from: setup.dataSet, to: season } : null;
          setup.dataSet = season;
        }
      }
      // A setup made elsewhere plays its season's teams, as a challenge link does: a season with clubs only (an NBA
      // season) plays clubs, one with nations only (FIFA 05) nations.
      if (setup.dataSet != null && !setHasLayer(setup.dataSet, setup.layer)) setup.layer = setHasClubs(setup.dataSet) ? 'clubs' : 'nations';
      // A sport with clubs only (American football: the NFL's) has no nations to choose.
      if (getSport(setup.sport).clubsOnly) setup.layer = 'clubs';
      // A sport with nations only (tennis: the Davis Cup's) has no clubs to choose.
      if (getSport(setup.sport).nationsOnly) setup.layer = 'nations';
      const clubScope = setClubScope(setup);
      if (clubScope !== setup.clubScope) setup.clubScope = clubScope;
      // The field changes with the theatre, so the managed team goes too, but a
      // preset leaves a chosen country's club theatre (and its clubs) as it was.
      const sameField = key === 'preset' && country && setup.layer === 'clubs';
      if (['sport', 'layer', 'scope', 'clubScope', 'preset', 'dataSet'].includes(key) && !sameField) setup.managedTeamId = '';
      // Fewer or more of a country's clubs: a cut map keeps its full map's first clubs, so the managed club stays while
      // it is among them.
      if (key === 'clubCount' && setup.managedTeamId && !this.keepsClub(state.setup, setup)) setup.managedTeamId = '';
      return { setup, seasonSwap };
    }, () => {
      if (this.state.phase !== 'setup') return;
      this.showSetupMap();
      this.showSetupSet();
      this.requestSeasons();
    });
  }

  /**
   * Whether a change of the number of a country's clubs (`before` → `after`) keeps the managed club: it is among the
   * first clubs the new map holds. Known from the map on show (its clubs are its full map's first, in order).
   */
  keepsClub(before, after) {
    // Any map that holds them will do: the map asked for, the one it is read from (a map of the top clubs), its full map.
    const id = domesticIdOf(before) ?? '', base = parseSplitId(id)?.base;
    const shown = getLoadedDomestic(id) || getLoadedDomestic(mapFileId(id)) || (base ? getLoadedDomestic(base) : null);
    const at = shown ? shown.clubs.findIndex(club => club.id === before.managedTeamId) : -1;
    const count = domesticEntry(after.clubScope)?.clubs ?? Infinity;
    return at >= 0 && at < count;
  }

  /**
   * A sport pick (src/sports/sportData.js): whether it applies now. The latest pick wins: any pick drops one still
   * loading, and a pick of the sport set up changes nothing more (its team stays picked). A sport whose players have not
   * loaded shows as picked while they load (sportLoad), and setup keeps the sport it had until they are here, holding
   * its steps and Launch. A pick made while another loads waits SETUP_LOAD_DELAY_MS first, so arrow keys stepping
   * through the cards load only the sport the player stays on.
   */
  pickSport(id, then = null) {
    const token = ++this.sportToken, waiting = this.state.sportLoad.id != null;
    clearTimeout(this.sportLoadTimer);
    if (sportDataLoaded(id)) {
      if (waiting) this.setState({ sportLoad: IDLE_SPORT_LOAD });
      return id !== getSport(this.state.setup.sport).id;
    }
    // `pickWith` (the pick's `then`) stays with it, so Retry after a failed load makes the whole choice again (Rugby's
    // Nations, not union's clubs).
    this.setState({ sportLoad: { id, state: 'loading', message: null, pickWith: then } });
    const current = () => token === this.sportToken && this.state.phase === 'setup';
    // Here, the pick applies as any pick of a loaded sport does, which also ends the wait.
    const load = () => loadSportData(id).then(() => { if (current()) this.pickSetup('sport', id, then); }, error => {
      if (current()) {
        this.setState({ sportLoad: { id, state: 'error', message: `${getSport(id).name} could not be loaded. ${error?.message || error}`,
          pickWith: then } });
      }
    });
    if (waiting) this.sportLoadTimer = setTimeout(() => { if (current()) load(); }, SETUP_LOAD_DELAY_MS);
    else load();
    return false;
  }

  /** Leaving setup (a launch or a restore) drops a sport pick still loading: it must not change the next setup. */
  dropSportPick() {
    this.sportToken++;
    clearTimeout(this.sportLoadTimer);
    if (this.state.sportLoad.id != null) this.setState({ sportLoad: IDLE_SPORT_LOAD });
  }

  /**
   * What the setup's Sport cards show of a pick still loading (null for none): its id, 'loading' or 'error' with the
   * message, Retry (that pick again) and Reload (the page, as after a deploy that renamed the players' files).
   */
  sportStatus() {
    const load = this.state.sportLoad;
    if (load.id == null) return null;
    return { ...load, onRetry: () => this.pickSetup('sport', load.id, load.pickWith ?? null), onReload: reloadPage };
  }

  exportProgress() {
    const data = this.state.phase === 'setup' && this.saved ? this.saved
      : { ...this.state, rngState: this.committedRngState(),
        metrics: { ...this.state.metrics, engagement: this.engagement.snapshot() } };
    const st = this.state;
    // A decision gate (signing, approach, target, elimination) already holds the campaign with no timers armed, and
    // the decision writes `paused: false` without touching the clock: pausing here would leave the clock frozen.
    const gated = !!(st.choice || st.tacticalChoice || st.pendingTarget || st.managerElimination || st.resultEntry);
    const pending = !gated && (st.autoplay || !!st.spin || (st.match && !st.match.done));
    if (pending) this.clock.pause();
    // The export pauses as Pause does, which also ends a skip ahead at the speed it started from.
    this.setState({ exportText: exportCampaign(data), exportFilename: `imperialism-${data.seed ?? 'campaign'}-match-${data.matches}.json`,
      ...(pending ? { autoplay: false, paused: true, ...(st.skipAhead ? { skipAhead: null, speed: st.skipAhead.speed } : {}) } : {}) });
  }

  downloadProgress() {
    const blob = new Blob([this.state.exportText], { type: 'application/json' });
    const url = URL.createObjectURL(blob), anchor = document.createElement('a');
    anchor.href = url; anchor.download = this.state.exportFilename;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    // Let the browser begin reading the blob before releasing its URL.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /**
   * The finished campaign's share image (README §Sharing a campaign), drawn once per result: a Promise of a PNG File,
   * or of null where the browser cannot draw it. The results start it as they open, so a phone's share sheet opens
   * while the tap still counts as the player's.
   */
  shareImageFile() {
    const st = this.state, champ = st.teams[st.aliveIds[0]];
    if (!champ || !this.geo || !canDrawShareImage()) return Promise.resolve(null);
    const key = `${st.campaignId}|${st.matches}|${champ.id}`;
    if (this.shareImage?.key === key) return this.shareImage.file;
    const victory = this.victoryPanel();
    // A country map's lands, as its map draws them.
    const lands = this.drawnLands();
    const shapes = lands ? lands.map(land => ({ id: land.id, d: land.d, bbox: land.bbox }))
      : this.geo.countries.map(country => {
        const path = this.displayGeo?.paths[country.id] || this.geo.paths[country.id];
        return path ? { id: country.id, d: path.d, bbox: path.bbox } : null;
      }).filter(Boolean);
    // The empty land the champion claimed, as the final map shows it.
    const land = this.claimLand(st);
    const claimed = land ? Object.keys(st.claims || {}).filter(id => st.claims[id] === champ.id && land.d.has(id))
      .sort().map(id => ({ d: land.d.get(id) })) : [];
    const card = buildShareCard({
      shapes, backdrop: this.domesticMap() ? this.backdrop : [], own: st.own, championId: champ.id, championName: champ.name, claimed,
      // The colour the final map gives the champion: clay when it is the team you manage.
      fill: !st.managementEnded && st.managedTeamId === champ.id ? V4.youFill
        : this.mapPalette(st)?.political.get(champ.id) || politicalFill(champ.id),
      frame: this.viewFocus, seed: st.seed,
      kicker: `Campaign complete · Round ${roman(st.round)}`,
      line: shareLine(victory), site: typeof window !== 'undefined' ? window.location.host : '',
      mark: champ.kind === 'club' ? { kind: 'crest', url: crestUrl(champ.id, st.settings?.dataYear ?? null), code: champ.code, color: champ.col }
        : { kind: 'flag', url: flagUrl(champ.flagId ?? champ.id), code: champ.code, color: champ.col },
    });
    const file = drawShareCard(card).then(blob => (blob ? new File([blob], card.filename, { type: 'image/png' }) : null), () => null);
    this.shareImage = { key, file };
    return file;
  }

  /** The results' Share image: the share sheet on a phone, a download elsewhere. Resolves to the line the results show. */
  async shareResultImage() {
    const file = await this.shareImageFile();
    if (!file) return 'This browser could not make the image.';
    const st = this.state, champ = st.teams[st.aliveIds[0]];
    const phone = typeof window !== 'undefined' && !!window.matchMedia?.('(max-width:699.98px), (pointer:coarse)').matches;
    const link = challengeUrl(this.pageBase, st.initialSettings || st.settings, st.seed);
    try {
      const outcome = await deliverShareImage(file, { phone, title: 'Imperialism',
        text: `${champ.name} ${this.victoryPanel().subtitle}. Play the same campaign: ${link}` });
      return outcome === 'shared' ? 'Image shared.' : outcome === 'downloaded' ? `Image saved as ${file.name}.` : '';
    } catch {
      return 'The image could not be shared or saved here.';
    }
  }

  async importProgress(file) {
    if (!file) return;
    // A later import, a launch, a restore or a conflict while this one waits for its file or its sport's players wins.
    const token = ++this.importToken, flow = this.flowToken;
    const current = () => token === this.importToken && flow === this.flowToken && !this.state.storageConflict;
    try {
      if (file.size > 5_000_000) throw new Error('Choose a campaign file smaller than 5 MB.');
      const text = await file.text(), sport = sportOfText(text);
      // A campaign of another sport is read whole once that sport's players are here (src/sports/sportData.js).
      if (sport && !sportDataLoaded(sport)) {
        try {
          await loadSportData(sport);
        } catch (error) {
          throw new Error(`${getSport(sport).name} could not be loaded, so this campaign cannot be imported: reload the page to try again. ${error?.message || error}`);
        }
      }
      if (!current()) return;
      const saved = parseCampaign(text);
      this.openStorageDialog('import', { campaign: saved });
    } catch (error) {
      // A refused file is no failed save: the campaign's last checkpoint stands, so `file` keeps the masthead's Unsaved
      // warning and the elimination note off, unless the last save itself had failed.
      if (current()) {
        this.setState(state => ({ saveStatus: { ok: false, file: state.saveStatus?.ok !== false || !!state.saveStatus?.file,
          message: error.message || 'Campaign import failed.' } }));
      }
    }
  }

  openStorageDialog(mode, extras = {}) {
    if (!this.state.storageDialog) this.storageReturn = { autoplay: this.state.autoplay, paused: this.state.paused };
    this.clock.pause();
    this.setState({ storageDialog: { mode, ...extras }, autoplay: false, paused: this.state.phase === 'playing',
      ...(mode === 'conflict' ? { storageConflict: true } : {}) });
  }

  closeStorageDialog() {
    if (this.state.storageConflict) return;
    // Close, Escape and Cancel import also mean "not that campaign" for a restore still loading its map.
    this.cancelRestore();
    const previous = this.storageReturn || { autoplay: false, paused: false };
    this.setState({ storageDialog: null, ...previous }, () => {
      if (!previous.paused) this.clock.resume();
      this.updateEngagement();
    });
  }

  continueSaved(campaign, fork = false, name) {
    if (!campaign || this.pendingDomesticId != null || this.pendingSport != null) return;
    // A country campaign is checked against its map before it replaces anything.
    return this.withCampaignMap(campaign, (_loaded, fitted) => {
      this.saved = fork ? forkCampaign(fitted, name) : fitted;
      this.setState({ storageDialog: null, storageConflict: false }, () => this.resume());
    });
  }

  /**
   * Restoring a country campaign needs its map first. Runs `then(loaded, fitted)`
   * once the map has loaded and the save fits it (synchronously when nothing has
   * to load); `fitted` is the save moved onto this build of the map. Otherwise
   * refuses with a clear message. World campaigns run at once, as saved.
   */
  withCampaignMap(campaign, then) {
    const id = domesticIdOf(campaign?.settings);
    if (!id) return then(null, campaign);
    const loaded = getLoadedDomestic(id);
    if (loaded) {
      const fitted = fitDomesticCampaign(campaign, loaded);
      if (fitted.error) {
        this.refuseRestore(fitted.error);
        // A campaign in play keeps no map it is not using.
        if (this.state.phase !== 'setup') this.retainMaps(0);
        return false;
      }
      return then(loaded, fitted.campaign);
    }
    const token = ++this.flowToken;
    const entry = domesticEntry(campaign.settings.clubScope);
    const name = entry?.name || NATIONS[mapFileId(id).slice(0, 3)]?.[0] || 'this country';
    const message = `Loading the map of ${name}…`;
    this.pendingDomesticId = id;
    this.retainMaps();
    this.setState(state => ({ restoring: { message, status: state.restoring?.status ?? state.saveStatus }, saveStatus: { ok: true, message } }));
    const current = () => {
      if (token !== this.flowToken) return false;
      this.endRestore();
      return true;
    };
    return this.loadCountry(id).then(() => {
      if (current()) return this.withCampaignMap(campaign, then);
      // Nor the map of a restore dropped while it loaded.
      if (this.state.phase !== 'setup') this.retainMaps(0);
      return false;
    }, error => {
      // A country this build no longer ships will not come back on a retry. (Offline, a copy the service worker
      // kept still loads, and the campaign resumes.)
      if (current()) {
        this.refuseRestore(entry ? `The map of ${name} could not be loaded, so the campaign cannot resume. ${error.message || error}`
          : `The map of ${name} is no longer in the game, so the campaign cannot resume. The save is kept.`);
      }
      return false;
    });
  }

  /**
   * Reading a saved campaign of another sport whole needs that sport's players (src/sports/sportData.js): runs `then()`
   * once they are here, at once when they already are. Meanwhile Saved campaigns shows the wait as it shows a country
   * map's, and closing it cancels. Players that will not load refuse with a message.
   */
  withCampaignSport(sport, then) {
    if (!sport || sportDataLoaded(sport)) return then();
    if (this.pendingDomesticId != null || this.pendingSport != null) return false;
    const token = ++this.flowToken, name = getSport(sport).name, message = `Loading ${name}…`;
    this.pendingSport = sport;
    this.setState(state => ({ restoring: { message, status: state.restoring?.status ?? state.saveStatus }, saveStatus: { ok: true, message } }));
    const current = () => {
      if (token !== this.flowToken) return false;
      this.pendingSport = null;
      this.setState(state => (state.restoring ? { restoring: null, saveStatus: state.restoring.status ?? null } : null));
      return true;
    };
    return loadSportData(sport).then(() => (current() ? then() : false), error => {
      if (current()) this.refuseRestore(`${name} could not be loaded, so this campaign cannot be opened: reload the page to try again. ${error?.message || error}`);
      return false;
    });
  }

  /** Saved campaigns' Resume (or Recover) of slot `id`, read whole once its sport's players are here. */
  openSavedCampaign(id, sport = campaignSport(id)) {
    return this.withCampaignSport(sport, () => {
      try {
        const inspection = inspectCampaign(id);
        if (inspection.state === 'ready') return this.continueSaved(inspection.campaign);
        // Its list entry named another sport than its checkpoint plays: that sport's players, then.
        if (inspection.state === 'unloaded' && inspection.sport !== sport) return this.openSavedCampaign(id, inspection.sport);
        this.setState({ storageDialog: { mode: 'recovery', ...inspection } });
      } catch (error) {
        this.setState(state => ({ storageDialog: state.storageDialog && { ...state.storageDialog, error: error.message } }));
      }
      return false;
    });
  }

  /** Saved campaigns' Rename of slot `id` (its checkpoint is written again, so it is read whole first). */
  renameSavedCampaign(id, name) {
    return this.withCampaignSport(campaignSport(id), () => {
      let result;
      // A slot deleted in another tab while the dialog was open cannot be renamed: say so rather than throw.
      try { result = renameCampaign(id, name); } catch (error) { result = { ok: false, message: error.message }; }
      // The quick-resume copy (no campaign open yet after a reload) takes the new revision too, or resuming
      // it reads as a change made in another tab, but only when it is the checkpoint the rename read (one revision
      // back). A copy another tab has since played past keeps its revision, so resuming it still raises that conflict
      // rather than writing the older progress over the other tab's. So does an open campaign's.
      const renamedFrom = copy => copy?.campaignId === id && (copy.revision || 0) === result.revision - 1;
      if (result.ok && renamedFrom(this.saved)) {
        this.saved = { ...this.saved, revision: result.revision, campaignName: result.campaignName };
      }
      if (result.ok && renamedFrom(this.state)) this.setState({ revision: result.revision, campaignName: result.campaignName });
      this.setState(state => ({ storageDialog: state.storageDialog && { ...state.storageDialog, error: result.ok ? null : result.message, notice: null } }));
    });
  }

  /** The pending restore is over (it ran, failed or was replaced). */
  endRestore() {
    this.pendingDomesticId = null;
    this.pendingSport = null;
    this.retainMaps();
    this.setState(state => state.restoring ? { restoring: null } : null);
  }

  /** Drop a restore still waiting for its map: its campaign must not replace anything later. */
  cancelRestore() {
    if (this.pendingDomesticId == null && this.pendingSport == null) return;
    this.flowToken++;
    this.pendingDomesticId = null;
    this.pendingSport = null;
    this.retainMaps();
    this.setState(state => state.restoring ? { restoring: null, saveStatus: state.restoring.status ?? null } : null);
  }

  refuseRestore(message) {
    // `refused`: the quick-resume card shows it beside Resume, since the status line sits far below on the setup screen.
    this.setState(state => ({ saveStatus: { ok: false, refused: true, message },
      ...(state.storageDialog ? { storageDialog: { ...state.storageDialog, error: message } } : {}) }));
  }

  /**
   * The wizard's team list (`managerTeams`): `{ id, name, rating, players, neighbours? }` sorted by name. `players` are
   * the five best lineup starters of the built squad (so "Best players" matches the opening ratings, competitive
   * presets included); `neighbours` are the land neighbours on the opening board, overseas territory included as at
   * launch (board 03 "Fronts"). Uses its own seeded RNG, never `this.rng`; cached per setup key. A country theatre
   * waits for its map (an empty list while it loads) and lists its clubs with their own codes and home sections.
   */
  setupTeams(setup = this.state.setup) {
    const domesticId = domesticIdOf(setup);
    const loaded = domesticId ? getLoadedDomestic(domesticId) : null;
    const sport = sportOf(setup);
    const key = JSON.stringify([setup.sport, setup.layer, setup.scope, setup.clubScope, setup.seed, setup.rosterPreset, !!this.geo,
      domesticId ? loaded?.meta.version || 'loading' : null, dataSetOf(setup) ? sport?.dataVersion || 'loading' : null]);
    if (this.setupTeamsCache?.key === key) return this.setupTeamsCache.teams;
    const { included, own } = this.opening(setup, makeRng(this.setupSeed(setup)));
    const ids = new Set(included.map(team => team.id));
    const opening = { ...own };
    if (setup.layer !== 'clubs') {
      for (const [shapeId, holder] of heldShapes(sport)) if (ids.has(holder)) opening[shapeId] = holder;
    }
    // Fronts on the board the campaign opens on: the country's sections, else the world (never a previewed country,
    // which this.geo may still show between a theatre pick and its showSetupMap callback).
    const geo = domesticId ? loaded?.geo : this.worldGeometry(mapYearOf(setup));
    const board = geo?.adj ? { geo, own: opening } : null;
    // Country clubs (ids like "d826-679") are unknown to the sport's club list: pass their own code and kind. One lineup
    // per team gives both its rating (teamEff's) and its best starters: selectLineup is pure, and filter copies before
    // the sort.
    const teams = included.map(team => {
      const lineup = selectLineup(team);
      return { id: team.id, name: team.name, code: team.code, isClub: team.kind === 'club',
        flagId: team.flagId ?? null, rating: lineup.rating,
        ...(loaded ? { meta: [team.conf, loaded.sectionNames[team.home]].filter(Boolean).join(' · ') } : {}),
        players: lineup.starters.filter(player => Number.isFinite(player?.rating))
          .sort((a, b) => b.rating - a.rating || String(a.name).localeCompare(String(b.name))).slice(0, 5)
          .map(player => ({ pos: player.pos, name: player.name, rating: player.rating, ...(player.gen ? { gen: true } : {}) })),
        ...(board ? { neighbours: [...empireNeighbors(board, team.id)] } : {}) };
    }).sort((a, b) => a.name.localeCompare(b.name));
    // What each team flies on the step-1 card in Flags mode (setupMapFlags): a nation its flag, a club its crest or,
    // without one, its monogram (its code).
    const marks = Object.fromEntries(included.map(team => [team.id,
      { kind: team.kind, flagId: team.flagId ?? null, col: team.col, code: team.code ?? null }]));
    // `year`: the chosen season's, whose crests the step-1 card shows (src/data/crests.js); null for today's season.
    this.setupTeamsCache = { key, teams, opening, homes: Object.keys(own), marks, year: sport?.dataYear ?? null };
    return teams;
  }

  /**
   * Step 1's map of a world theatre: the board it opens on, framed as the campaign's opening camera frames it (Europe
   * for the UEFA nations, else the teams' starting land). A country theatre has its own card (`domesticStatus`), and
   * so does the moment a previewed country still holds this.geo after the theatre changed. Render-safe: no setState.
   */
  setupMapPreview(setup = this.state.setup) {
    if (!this.geo || this.domesticId || domesticIdOf(setup)) return null;
    this.setupTeams(setup);
    const { opening, homes } = this.setupTeamsCache;
    // The theatre the sport plays (a season still loading: the choice as it stands).
    const sport = sportOf(setup);
    const scope = setup.layer === 'clubs' ? null : sport ? nationTheatre(sport, setup.scope).id : setup.scope;
    const focus = isEuropeanScope(scope) ? this.europeFocus() : null;
    return theatreMapPreview({ countries: this.geo.countries, paths: this.displayGeo?.paths, basePaths: this.geo.paths,
      palette: this.setupBoardPalette(opening), own: opening, frameIds: homes, focus });
  }

  setupSeed(setup = this.state.setup) {
    const entered = String(setup.seed || '').trim();
    return entered ? (/^\d+$/.test(entered) ? Number(entered) >>> 0 : hashStr(entered)) : this.openingSeed;
  }

  opening(su, rng) {
    const sport = sportOf(su), clubLayer = su.layer === 'clubs';
    // Nobody plays until a chosen data set has loaded, as with a country map.
    if (!sport) return { included: [], own: {}, scopeName: this.scopeName(su) };
    let included, own = {}, scopeName;
    const domesticId = domesticIdOf(su);
    if (domesticId) {
      // Each club starts on its group of sections (just its home on a 100-club
      // map). Nobody plays until the map has loaded. A season's clubs on a map of
      // their day take its land and colours, with the season's players.
      const loaded = getLoadedDomestic(domesticId);
      const season = sport.clubMap || loaded?.meta.seasons ? new Map(sport.clubs.map(club => [club.id, club])) : null;
      included = loaded ? loaded.clubs.map(row => buildClub(season ? seasonClub(row, season.get(row.id)) : row, sport)) : [];
      if (loaded) own = { ...loaded.startOwners };
      scopeName = domesticLabel(su.clubScope);
    } else if (clubLayer) {
      // A data set with no Europe maps: its strongest clubs dealt onto the world.
      const scope = CLUB_SCOPES(sport).find(x => x.id === su.clubScope) || CLUB_SCOPES(sport)[0];
      included = sport.clubs.filter(scope.filter).map(c => buildClub(c, sport));
      scopeName = plainScopeName(scope.name);
      // World clubs always seed on the world map of their season, even while a country preview is shown.
      const world = this.worldGeometry(mapYearOf(su));
      if (world) {
        own = seedClubs(world, included);
        included = included.filter(c => Object.values(own).includes(c.id));
      }
    } else {
      const all = fieldedNations(sport).map(id => buildTeam(id, rng, sport));
      // Where the sport is played: a theatre it does not offer gives way to its heartland, as setup shows.
      const scope = nationTheatre(sport, su.scope);
      included = scope.id === 'world' ? all : scope.id === 'elite' ? eliteNations(all, sport) : all.filter(scope.filter);
      for (const team of included) own[team.id] = team.id;
      scopeName = plainScopeName(scope.name);
    }
    if (sport.id === 'basketball' && su.rosterPreset === 'competitive')
      included = Object.values(competitiveBasketballTeams(Object.fromEntries(included.map(team => [team.id, team])), 'competitive'));
    return { included, own, scopeName };
  }

  /**
   * The setup screen's Launch. Setting up a country map takes a moment, so the
   * button first shows that it is preparing and the work starts after that
   * paint. World theatres launch at once, as before.
   */
  launchCampaign() {
    if (!domesticIdOf(this.state.setup)) return this.startCampaign();
    if (this.state.launching) return;
    let started = false, frame = null, timer = null;
    const start = () => {
      if (started) return;
      started = true;
      // Whichever of the frame and the fallback timer loses is cancelled, so nothing stays pending after kickoff.
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      // After the frame that shows the busy button (a hidden tab paints nothing, so a timer stands in).
      setTimeout(() => {
        const done = () => this.setState({ launching: false });
        if (this.state.phase !== 'setup') return done();
        Promise.resolve(this.startCampaign()).finally(done);
      }, 0);
    };
    this.setState({ launching: true }, () => {
      frame = requestAnimationFrame(start);
      timer = setTimeout(start, 100);
    });
  }

  startCampaign() {
    // A sport picked before its players loaded is not set up yet: Launch waits for it (setup holds the button).
    if (this.state.phase === 'setup' && this.state.sportLoad.id != null) return;
    this.dropSportPick();
    this.cancelRestore();
    // No setup-screen map or data set load outlives the setup screen.
    clearTimeout(this.setupLoadTimer);
    clearTimeout(this.setupSetTimer);
    let su = this.state.setup;
    const domesticId = domesticIdOf(su), dataSet = dataSetOf(su);
    const token = ++this.flowToken;
    if (domesticId && !getLoadedDomestic(domesticId)) {
      // The setup screen waits for the map, but a retry or test may arrive first.
      const name = domesticEntry(su.clubScope)?.name || 'this country';
      return this.loadCountry(domesticId).then(() => token === this.flowToken && this.startCampaign(), error => {
        if (token === this.flowToken) this.setState({ saveStatus: { ok: false, message: `The map of ${name} could not be loaded. ${error.message || error}` } });
      });
    }
    if (dataSet && !getLoadedFootballSet(dataSet)) {
      // As with a country map: the setup screen waits for the data set, a retried setup loads it first.
      const name = this.setName(dataSet);
      return this.loadSet(dataSet).then(() => token === this.flowToken && this.startCampaign(), error => {
        if (token === this.flowToken) this.setState({ saveStatus: { ok: false, message: `The ${name} season could not be loaded, so this setup cannot start. ${error.message || error}` } });
      });
    }
    const seed = this.setupSeed(su);
    this.rng = makeRng(seed);
    const clubLayer = su.layer === 'clubs';
    const sport = sportOf(su);
    // The campaign keeps the nation theatre it plays, not a choice its sport does not offer.
    if (!clubLayer && sport) su = { ...su, scope: nationTheatre(sport, su.scope).id };
    const { included, own, scopeName } = this.opening(su, this.rng);
    // No team picked: launch the one the wizard suggested (the same seed builds the same opening, ranked the same
    // way), unless setup was opened to pick another team.
    if (su.role === 'manager' && !included.some(team => team.id === su.managedTeamId) && this.state.setupSuggest !== false) {
      const suggested = suggestedTeamId(included.map(team => ({ id: team.id, name: team.name, rating: teamEff(team) })));
      if (suggested) su = { ...su, managedTeamId: suggested };
    }
    if (su.role === 'manager' && !included.some(team => team.id === su.managedTeamId)) {
      this.setState({ saveStatus: { ok: false, message: 'Choose the team you will manage before launching.' } });
      return;
    }
    this.clearTimers();
    // The setup screen's team list and map card would pin its fitted paths for the whole campaign.
    this.setupTeamsCache = null;
    this.engagement = new SessionEngagement();
    // Stale stamps from a retried campaign never outlive their map or data set.
    const { domesticVersion: _previousMap, dataVersion: _previousSet, dataYear: _year, dataSeason: _season, ...chosen } = su;
    const settings = { ...DEFAULT_SETUP, ...chosen, ...this.launchRules(su), seed: String(seed),
      ...(domesticId ? { domesticVersion: getLoadedDomestic(domesticId).meta.version } : {}),
      dataSet, ...(dataSet ? { dataVersion: sport.dataVersion, dataYear: sport.dataYear, dataSeason: sport.dataSeason } : {}) };

    const teams = {};
    const stats = {};
    for (const t of included) {
      teams[t.id] = t;
      stats[t.id] = { conq: 0, steals: [] };
      // Squad quality at kick-off, so acquisitions can be measured against it.
      t.baseEff = teamEff(t);
      t.baseAvg = squadAverage(t);
    }
    if (!clubLayer) {
      // Overseas territory, and a data set's merged federations, come with their holder if it is playing.
      for (const [shapeId, holder] of heldShapes(sport)) {
        if (teams[holder]) own[shapeId] = holder;
      }
    }
    this.useGeometry(domesticId, mapYearOf(settings));
    this.retainMaps(0);
    this.fitMap(Object.keys(own), su);
    // Empty land a team already encloses at kick-off takes its colour.
    const claims = this.openingClaims({ own, settings });
    this.setState(
      {
        phase: 'playing',
        settings,
        initialSettings: { ...settings },
        turnQueue: [], turnIndex: 0, pendingTarget: null, view: 'map', viewSource: 'user', tacticalPreview: false,
        phoneMore: false, focusLayout: null, targetHoverId: null,
        managedTeamId: su.role === 'manager' ? su.managedTeamId : null, managementEnded: false,
        managerElimination: null, tacticalChoice: null, resultEntry: null, resultDraft: null, decisionLedger: [], historyFilter: '',
        campaignId: createCampaignId(), revision: 0,
        campaignName: `${campaignLabel(settings, scopeName)}${su.role === 'manager' ? ' · ' + included.find(team => team.id === su.managedTeamId).name : ''}`,
        storageDialog: null, storageConflict: false,
        // clearTimers() above dropped the tasks that would clear a previous campaign's notice and goal toast.
        pu: null, toast: null,
        // A challenge link's note belongs to the setup it filled in.
        challenge: null,
        teams,
        own,
        claims,
        aliveIds: included.map(t => t.id),
        fallen: [],
        stats,
        round: 0,
        matches: 0,
        match: null,
        spin: null,
        atk: null,
        queue: [],
        batchTotal: 0,
        autoplay: false,
        // A skip ahead never carries into another campaign; its speed does come back.
        skipAhead: null, ...this.handBackSpeed(),
        selected: null,
        flash: {},
        tab: 'power',
        confirmNew: false,
        battles: [],
        paused: false, history: [], selectedHistoryId: null, choice: null, series: null, exportText: null,
        followedId: su.role === 'manager' ? su.managedTeamId : null,
        pauseFollow: false, seed, rngState: this.rng.getState(), conquestIds: [], focusBounds: null,
        startedAt: Date.now(), completedAt: null, metrics: { leaderChanges: 0, acquisitions: [], previousLeader: null },
        log: [
          {
            t: 'sys',
            r: 0,
            txt: 'CAMPAIGN START — ' + included.length + (clubLayer ? ' CLUBS' : ' NATIONS') + ' · THEATRE: ' + scopeName.toUpperCase(),
            chip: C.textMute,
          },
        ],
      },
      () => {
        this.persist();
        // In the installed app, every team's crest (of its season) or flag, so the campaign looks the same offline (README §Running it).
        keepCampaignMarks(teamMarkUrls(teams, this.state.settings?.dataYear ?? null));
      },
    );
  }

  resume() {
    const s = this.saved;
    if (!s) return;
    // A country campaign waits for its map; world campaigns restore synchronously.
    return this.withCampaignMap(s, (loaded, fitted) => this.restoreCampaign(fitted, loaded));
  }

  restoreCampaign(s, loaded) {
    this.flowToken++;
    this.dropSportPick();
    this.endRestore();
    this.clearTimers();
    this.setupTeamsCache = null;
    this.engagement = new SessionEngagement(s.metrics?.engagement);
    this.rng = makeRng(s.seed ?? 1);
    this.rng.setState(s.rngState ?? s.seed ?? 1);
    this.useGeometry(loaded ? loaded.meta.id : null, mapYearOf(s.settings));
    this.retainMaps(0);
    this.fitMap(Object.keys(s.own), s.settings);
    // A save from another build was moved club by club onto this map; its saved draw is stale.
    const remapped = !!loaded && s.settings.domesticVersion !== loaded.meta.version;
    const message = s.legacy ? 'Legacy campaign restored. Future matches use the saved seed.'
      : remapped ? `Campaign restored on an updated map of ${loaded.meta.name}.${s.spin ? ' The interrupted draw starts again.' : ''}`
        : 'Campaign restored';
    // The dropped draw's round-robin turn was committed with it: step back so the same attacker draws again
    // (nextTurn keeps the round when it finds that entry). Random order needs nothing.
    const redraw = remapped && !!s.spin && { ...DEFAULT_SETUP, ...s.settings }.turnOrder === 'round-robin';
    const restored = {
      phase: s.phase === 'victory' ? 'victory' : 'playing',
      settings: { ...DEFAULT_SETUP, ...s.settings, ...(loaded ? { domesticVersion: loaded.meta.version } : {}) },
      initialSettings: s.initialSettings || { ...DEFAULT_SETUP, ...s.settings },
      managedTeamId: s.managedTeamId || (s.settings.role === 'manager' && !s.managementEnded ? s.followedId : null),
      managementEnded: !!s.managementEnded, managerElimination: s.managerElimination || null,
      tacticalChoice: s.tacticalChoice || null, decisionLedger: s.decisionLedger || [],
      // A match that was waiting for its score waits again, with blank fields.
      resultEntry: s.resultEntry || null, resultDraft: s.resultEntry ? { ...EMPTY_DRAFT } : null,
      historyFilter: s.historyFilter || '', selectedHistoryId: s.selectedHistoryId || null,
      campaignId: s.campaignId || createCampaignId(), revision: s.revision || 0, campaignName: s.campaignName || campaignLabel(s.settings, this.scopeName(s.settings)),
      // A New campaign asked of the campaign this one replaces is not this one's: it asks again before leaving it.
      storageDialog: null, storageConflict: false, confirmNew: false,
      // clearTimers() above dropped the tasks that would clear the outgoing campaign's notice and goal toast.
      pu: null, toast: null,
      teams: s.teams,
      own: s.own,
      // A save from before claims (or from another build of the map) keeps what still fits and encloses afresh.
      claims: this.openingClaims({ own: s.own, settings: { ...DEFAULT_SETUP, ...s.settings } }, s.claims),
      aliveIds: s.aliveIds,
      fallen: s.fallen || [],
      stats: s.stats || {},
      log: s.log || [],
      round: s.round || 0,
      matches: s.matches || 0,
      queue: s.queue || [],
      batchTotal: s.batchTotal || 0,
      match: s.match || null,
      spin: null,
      atk: null,
      autoplay: false,
      selected: null,
      flash: {},
      battles: [],
      tab: 'power',
      paused: false, seed: s.seed ?? 1, rngState: s.rngState ?? 1, history: s.history || [], exportText: null,
      series: s.series || null, followedId: s.followedId || null, pauseFollow: !!s.pauseFollow,
      choice: s.choice || null, conquestIds: s.conquestIds || [],
      startedAt: s.startedAt || Date.now(), completedAt: s.completedAt || (s.aliveIds.length === 1 ? s.savedAt : null),
      metrics: s.metrics || { leaderChanges: 0, acquisitions: [], previousLeader: null },
      saveStatus: { ok: true, message },
      turnQueue: s.turnQueue || [], turnIndex: redraw ? Math.max(0, (s.turnIndex || 0) - 1) : s.turnIndex || 0,
      pendingTarget: s.pendingTarget || null,
      view: 'map', viewSource: 'user', tacticalPreview: false, phoneMore: false, focusLayout: null, targetHoverId: null,
      skipAhead: null, ...this.handBackSpeed(),
    };
    const gated = s.choice || s.tacticalChoice || s.managerElimination || s.pendingTarget || s.resultEntry;
    // A restored unapplied match is presented again: the same auto-switch rule as a kickoff (DEC D11).
    const autoView = !gated && s.match && !s.match.applied
      ? this.autoMatchView({ ...this.state, ...restored }, s.match.aId, s.match.dId, { express: !!s.match.express, instant: !!s.match.instant }) : {};
    // A reloaded signing is framed like a live one (A-2): the taken land beside the article (pure, no RNG).
    const signingFocus = s.choice ? this.conquestFocus({ ...this.state, ...restored }) : {};
    this.setState({ ...restored, ...autoView, ...signingFocus }, () => {
      // A decision gate holds the campaign: nothing is presented or redrawn until it is answered.
      if (!gated && s.match && !s.match.applied) this.presentMatch();
      else if (!gated && s.spin && !remapped) this.startMatch(s.spin.attackerId, s.spin.targetId, s.spin);
      this.persist();
      keepCampaignMarks(teamMarkUrls(s.teams, this.state.settings?.dataYear ?? null));
      // The checkpoint re-stamps the map version; keep telling the player why the draw restarts.
      if (remapped) this.setState(state => state.saveStatus?.ok && !state.storageConflict ? { saveStatus: { ...state.saveStatus, message } } : null);
    });
  }

  discardSave() {
    this.cancelRestore();
    clearSave(this.state.campaignId || this.saved?.campaignId);
    this.saved = null;
    this.setState({ hasSave: false, savedMeta: null });
  }

  /** Delete a saved campaign slot for good (from Saved campaigns, after confirmation). */
  deleteSavedCampaign(id) {
    const st = this.state, playing = st.phase === 'playing' || st.phase === 'victory';
    if (playing && id === st.campaignId) return;
    const result = deleteCampaign(id);
    if (result.ok && this.saved?.campaignId === id) {
      this.saved = null;
      this.setState({ hasSave: false, savedMeta: null });
    }
    if (result.ok && !playing && st.campaignId === id) this.setState({ campaignId: null, revision: 0 });
    this.setState(state => ({ storageDialog: state.storageDialog && { ...state.storageDialog, error: result.ok ? null : result.message,
      notice: result.ok ? 'Campaign deleted from this browser.' : null } }),
    // A campaign that could not be saved for lack of space saves now.
    () => { if (result.ok && playing && this.state.saveStatus?.quota) this.persist(); });
  }

  /** Keep the previous campaign until a replacement is actually launched. */
  newCampaign() {
    if (!this.state.confirmNew) {
      this.setState({ confirmNew: true });
      return;
    }
    this.openSetup();
  }

  /**
   * Back to setup with a fresh opening seed (a blank seed field means a new draw), from the masthead or the results.
   * `step` is the wizard step it opens on (3, Your role, for "Another team" after a defeat); `suggest: false` makes a
   * manager pick a team instead of launching the suggested one.
   */
  openSetup({ step = 1, suggest = true } = {}) {
    this.clearTimers();
    this.cancelRestore();
    this.flowToken++;
    this.openingSeed = Date.now() >>> 0;
    this.challengeTeam = null;
    this.setupTeamsCache = null;
    // A setup of teams no longer set up (rugby league's nations, from a campaign saved with them) opens on its sport's.
    const setup = offeredSetup(this.state.setup);
    this.showSetupMap(setup, true);
    this.showSetupSet();
    this.setState({
      phase: 'setup',
      ...(setup !== this.state.setup ? { setup } : {}),
      setupStep: step,
      setupSuggest: suggest !== false,
      seasonSwap: null,
      skipAhead: null, ...this.handBackSpeed(),
      confirmNew: false,
      autoplay: false,
      match: null,
      spin: null,
      atk: null,
      queue: [],
      pu: null,
      toast: null,
      paused: false,
      tacticalChoice: null, choice: null, managerElimination: null, resultEntry: null, resultDraft: null,
      turnQueue: [], turnIndex: 0, pendingTarget: null, view: 'map', viewSource: 'user', tacticalPreview: false,
      phoneMore: false, focusLayout: null, targetHoverId: null,
    });
  }

  managedId(state = this.state) {
    // Adopt the identity once when migrating an older manager checkpoint.
    return state.managementEnded ? null : state.managedTeamId || (state.settings.role === 'manager' ? state.followedId : null);
  }

  continueAsSpectator() {
    this.clock.resume();
    // Follow the team that knocked you out (it just won, so it is still in): its story carries on from yours. The fallen
    // team stays on record as the managed team.
    const conqueror = this.state.managerElimination?.opponentId;
    const followedId = conqueror && this.state.aliveIds.includes(conqueror) ? conqueror : this.state.followedId;
    // The elimination cleared every timer, including the ones that would clear the final match's goal toast.
    this.setState({ managerElimination: null, retrySetup: null, managementEnded: true, followedId, autoplay: false, paused: false,
      pu: null, toast: null, phase: this.state.aliveIds.length === 1 ? 'victory' : 'playing' }, () => this.persist());
  }

  /**
   * Try again after a defeat with the same team and rules: the same draw (the campaign's seed, so the opening replays)
   * or, with `newDraw`, a fresh one (a blank seed draws `openingSeed`, moved off the old seed).
   */
  retryManager({ newDraw = false } = {}) {
    const setup = { ...DEFAULT_SETUP, ...choiceOf(this.state.initialSettings || this.state.settings),
      seed: newDraw ? '' : String(this.state.seed), managedTeamId: this.state.managedTeamId };
    // The save holds a data set campaign's players, but playing its setup again needs the set itself. The dialog
    // reports the load, not the save status: the checkpoint was saved whatever happens to the set.
    const dataSet = dataSetOf(setup), elimination = this.state.managerElimination;
    if (dataSet && !getLoadedFootballSet(dataSet)) {
      const token = ++this.flowToken, name = this.setName(dataSet);
      // Gone once the player has followed the remaining teams instead, or another campaign has opened.
      const current = () => token === this.flowToken && this.state.managerElimination === elimination;
      this.setState({ retrySetup: { elimination, state: 'loading', message: `Loading the ${name} season…` } });
      return this.loadSet(dataSet).then(() => current() && this.retryManager({ newDraw }), error => {
        if (current()) this.setState({ retrySetup: { elimination, state: 'error',
          message: `This setup needs the ${name} season, which could not be loaded. ${error.message || error}` } });
      });
    }
    if (newDraw) {
      const fresh = Date.now() >>> 0;
      this.openingSeed = fresh === Number(this.state.seed) ? (fresh + 1) >>> 0 : fresh;
    }
    this.clearTimers();
    // The same draw launches with the campaign's seed; the setup's seed field then goes back to what the player left
    // there, or the next New campaign would replay this draw too.
    const seedField = this.state.setup.seed;
    const restoreSeedField = () => this.setState(state => (state.setup.seed === setup.seed ? { setup: { ...state.setup, seed: seedField } } : null));
    this.setState({ setup, managerElimination: null, retrySetup: null }, () => {
      // At once, or once the country map or season the launch waits for has loaded.
      const launch = this.startCampaign();
      if (typeof launch?.then === 'function') launch.then(restoreSeedField); else restoreSeedField();
    });
  }

  /**
   * "Another team" after a defeat: the same campaign's setup, opened on Your role with no team chosen yet (and none
   * suggested, so Launch waits for the pick).
   */
  chooseAnotherTeam() {
    const setup = { ...DEFAULT_SETUP, ...choiceOf(this.state.initialSettings || this.state.settings), role: 'manager', managedTeamId: '',
      seed: '' };
    // A campaign saved on a theatre this build no longer offers opens on the one that replaced it.
    if (setup.layer === 'clubs') setup.clubScope = setClubScope(setup);
    this.setState({ setup, retrySetup: null }, () => this.openSetup({ step: 3, suggest: false }));
  }

  // ---------- transient overlays ----------

  /** Show a centre-screen popup, replaced rather than stacked if another arrives. */
  showPopup(data, duration) {
    const k = (this.popupKey = (this.popupKey || 0) + 1);
    this.setState({ pu: { ...data, k } });
    this.after(duration, () => {
      if (this.state.pu && this.state.pu.k === k) this.setState({ pu: null });
    });
  }

  showToast(data, duration) {
    const k = (this.toastKey = (this.toastKey || 0) + 1);
    this.setState({ toast: { ...data, k } });
    this.after(duration, () => {
      if (this.state.toast && this.state.toast.k === k) this.setState({ toast: null });
    });
  }

  // ---------- match flow ----------

  nextAction() {
    const st = this.state;
    if (st.phase !== 'playing' || st.aliveIds.length <= 1 || st.paused || st.choice || st.tacticalChoice || st.managerElimination || st.storageDialog || st.storageConflict || st.pendingTarget
      || st.resultEntry) return;
    if (st.match && !st.match.applied) return;
    if (st.spin) return;
    // A turn is already under way. React 18 commits a timer task's updates in a later task, so until then this.state
    // still shows the settled match while the next turn has drawn and simulated. A second start in that gap would draw
    // again and play a different campaign from the same seed: two turn timers due together (Play re-arms the turn timer
    // a pause held, and schedules its own), or a Next match click. Only a draw and its match move the campaign's random
    // state (markDraw), and componentDidUpdate records it at every commit that holds them, so a state past the last
    // such commit is a turn in flight.
    if (this.committedRng !== undefined && this.rng?.getState?.() !== this.committedRng) return;
    // The random state this turn starts from: its fast-forwarded kickoff waits for its result only when the last
    // checkpoint holds this state (expressKickoffReplays).
    this.turnFrom = this.rng?.getState?.();
    // A view switched automatically for the last match returns to the map at the next turn (DEC D11). No timers.
    const back = st.viewSource === 'auto' ? { view: 'map', viewSource: 'user' } : {};
    if (st.viewSource === 'auto') this.setState(back);
    if (st.series && st.aliveIds.length === 2) {
      const [a, b] = st.series.teamIds;
      // The next game kicks off in this task, its turn as startMatch's `decided`, as a queued pair does: the guard above
      // sees its draw. Kicked off from a commit's callback, two starts due together (Play re-arming a held turn beside
      // its own timer) both passed the guard, and the game was simulated and presented twice.
      this.startMatch(a, b, {}, undefined, {}, { ...back, round: st.round + 1, queue: [], turnQueue: [], turnIndex: 0 });
      return;
    }

    if (st.queue.length) {
      const queue = st.queue.slice();
      const next = queue.shift();
      // The queue commits with the kickoff, as startMatch's `decided`: a commit of its own was never painted. The
      // view's return goes in too, because startMatch reads the view before React has committed it (autoMatchView).
      this.startMatch(next[0], next[1], {}, undefined, {}, { ...back, queue });
      return;
    }
    if (st.settings.pacing === 'duel') this.beginTurn();
    // A batch's first kickoff commits with its draw, so it carries the view's return as a queued pair's does.
    else if (st.settings.pacing === 'blitz') this.beginBlitz(back);
    else this.beginChaos(back);
  }

  beginDuel(...args) { return turnM.beginDuel.apply(this, args); }

  animateDuel(...args) { return turnM.animateDuel.apply(this, args); }

  lockDuel(...args) { return turnM.lockDuel.apply(this, args); }

  beginBlitz(back = {}) {
    const st = this.state;
    const { pairs, bye } = drawBlitzPairs(this.rng, this.board());
    this.markDraw();
    if (!pairs.length) return;

    const log = st.log.slice();
    // The field halves when everyone is paired; with a bye (its own line) it does not: three teams leave two.
    log.push({ t: 'sys', r: st.round + 1, txt: `BLITZ ROUND — ${pairs.length} ${pairs.length === 1 ? 'MATCH' : 'MATCHES'}${bye ? '' : ', FIELD HALVES'}`,
      chip: C.textMute });
    if (bye) log.push({ t: 'sys', r: st.round + 1, txt: 'BYE — ' + st.teams[bye].name.toUpperCase() + ' SITS OUT', chip: C.textMute });

    this.startBatch(pairs, log, back);
  }

  beginChaos(back = {}) {
    const st = this.state;
    const pairs = drawChaosPairs(this.rng, this.board());
    this.markDraw();
    const log = st.log.slice();
    log.push({
      t: 'sys',
      r: st.round + 1,
      txt: 'CHAOS DRAW — ' + pairs.length + ' MATCH(ES) DRAWN BEFORE A NAME REPEATED',
      chip: C.textMute,
    });
    this.startBatch(pairs, log, back);
  }

  /** `back`: nextAction's return to the map (view, viewSource), queued in the same tick and not committed yet. */
  startBatch(pairs, log, back = {}) {
    const [first, ...rest] = pairs;
    // The round commits with its first kickoff (startMatch's `decided`), as a queued pair does (nextAction). Committed
    // on its own, it was saved as a checkpoint whose queue had already lost the first pair: resuming that checkpoint
    // (after the kickoff's save failed, or a crash) skipped the match and played another campaign than the seed's.
    this.startMatch(first[0], first[1], {}, undefined, {}, {
      ...back, round: this.state.round + 1, queue: rest, batchTotal: pairs.length, log: log.slice(-LOG_CAP),
      match: null, spin: null, atk: null, pu: null, toast: null,
    });
  }

  /**
   * `decided` is the fields of the decision or turn that leads to this kickoff: chooseTactic's tactic, a fast-forwarded
   * turn's round and turn order (beginDuel), a queued pair's queue (nextAction). They are read as committed and
   * committed in one update with the match, with the tactical gate, or alone when no match starts. `decided` must
   * hold every field queued in the same tick that this reads, such as nextAction's return to the map (view and
   * viewSource, read by autoMatchView): React has not committed them yet, so this.state still has the old values.
   */
  startMatch(attackerId, defenderId, route = {}, tactic, options = {}, decided = null) {
    const st = decided ? { ...this.state, ...decided } : this.state;
    const a = st.teams[attackerId];
    const d = st.teams[defenderId];
    if (!a || !d) { if (decided) this.setState(decided); return; }
    this.clearDraw();

    const sport = this.sport();
    const managedId = this.managedId(st);
    const baseDrama = UNCERTAINTY_PRESETS[st.settings.uncertainty]?.drama ?? Number(CONFIG.matchDrama);
    // Home advantage (a launch rule, off by default): the defender plays at home.
    const home = st.settings.homeAdvantage === 'on';
    // Scores entered by you (Show matches, src/engine/enteredResult.js): the match waits for the score the player
    // types in, and no tactical gate comes first, since an approach plays no part in a match played elsewhere.
    // `options.result` is that score (submitResult); `options.simulate` plays this match on the model after all
    // (simulateEntry). The turn in `decided` commits with the wait, as with the tactical gate.
    const entered = options.result || null;
    if (!entered && !options.simulate && entersResults(st.settings)) {
      if (st.resultEntry) { if (decided) this.setState(decided); return; }
      this.clearTimers();
      // A skip ahead stops here, as at any decision: its speed comes back, and its autoplay resumes after the result.
      const skip = st.skipAhead;
      this.setState({ ...decided, resultEntry: { aId: attackerId, dId: defenderId, route,
        resumeAutoplay: skip ? skip.autoplay : st.autoplay, openedAt: Date.now() }, resultDraft: { ...EMPTY_DRAFT },
        ...(skip ? { skipAhead: null, speed: skip.speed } : {}),
        // clearTimers() above also dropped applyConquest's hatch reset: clear the flash with the notice and toast.
        match: null, spin: null, pu: null, toast: null, flash: {}, autoplay: false, paused: false }, () => this.persist());
      return;
    }
    if ([attackerId, defenderId].includes(managedId) && !tactic && !entered) {
      // Fast-forward's shortcut reaches the gate for a manager who follows another team, with the turn in `decided`:
      // it commits with the gate, or alone when a gate is already open.
      if (st.tacticalChoice) { if (decided) this.setState(decided); return; }
      this.clearTimers();
      const manager = st.teams[managedId], opponent = managedId === attackerId ? d : a;
      const options = this.approachOptions(st, attackerId, defenderId);
      // A skip ahead stops here, your next decision: it hands back its speed, and the autoplay it started from is what
      // resumes after the kick-off.
      const skip = st.skipAhead;
      this.setState({ ...decided, managedTeamId: managedId, tacticalChoice: { aId: attackerId, dId: defenderId, route,
        managerName: manager.name, opponentName: opponent.name, options, resumeAutoplay: skip ? skip.autoplay : st.autoplay, openedAt: Date.now() },
        ...(skip ? { skipAhead: null, speed: skip.speed } : {}),
        // clearTimers() above also dropped applyConquest's hatch reset: clear the flash with the notice and toast.
        match: null, spin: null, pu: null, toast: null, flash: {}, autoplay: false, paused: false, tacticalPreview: false }, () => this.persist());
      return;
    }
    const params = tacticalMatchParameters({ attacker: a, defender: d, managedId, tactic, drama: baseDrama, home });
    const { effA, effD, drama } = params;
    // An entered score has no events: who scored, and when, happened in the game it was played in.
    const sim = entered ? { ga: entered.ga, gd: entered.gd, tie: entered.tie, winner: entered.winner, ev: [] }
      : sport.simulate(this.rng, a, d, drama, effA, effD, { home });
    const probabilities = estimateWinProbability({ sport, attacker: a, defender: d, drama, effA, effD, home, samples: 512 });
    const important = [attackerId, defenderId].includes(st.followedId) || [attackerId, defenderId].includes(managedId) || st.aliveIds.length === 2
      || (sim.winner === attackerId ? effA + CONFIG.upsetThreshold <= effD : effD + CONFIG.upsetThreshold <= effA);
    const series = st.aliveIds.length === 2 && st.settings.finale === 'best-of-three'
      ? st.series || { teamIds: [attackerId, defenderId], wins: { [attackerId]: 0, [defenderId]: 0 }, games: 0 } : null;
    // Your match plays live at 1× whatever speed skims the rest (Fast-forward included); finishMatch hands the chosen
    // speed back, unless you change the speed during the match.
    const watch = !options.instant && !entered && (st.settings.express || st.settings.resolution === 'ticker') && this.ownMatch(st, attackerId, defenderId);
    if (watch && st.speed !== 1 && this.speedRestore == null) this.speedRestore = st.speed;
    this.setState({
      ...decided,
      series,
      ...(watch ? { speed: 1 } : {}),
      match: {
        aId: attackerId,
        dId: defenderId,
        effA,
        effD,
        ga: 0,
        gd: 0,
        shown: [],
        allEv: sim.ev,
        tie: sim.tie,
        tieShown: null,
        winner: sim.winner,
        finalGa: sim.ga,
        finalGd: sim.gd,
        status: sport.labels.live,
        applied: false,
        done: false,
        odds: { a: probabilities.attacker, b: probabilities.defender },
        series: series ? { aWins: series.wins[attackerId], bWins: series.wins[defenderId], bestOf: 3 } : null,
        routeLabel: route.routeLabel || '', routeKind: route.routeKind || 'straight',
        // Empty land on the line of attack: its winner claims it (applyConquest).
        crossed: this.matchCrossings(st, attackerId, defenderId, route),
        tactic: [attackerId, defenderId].includes(managedId) && !entered ? params.tactic : null,
        tacticalBonus: params.bonus, matchDrama: drama,
        express: !entered && this.fastPlayback(st) && !important,
        instant: !!options.instant || !!entered,
        // A typed-in score: shown at once, with no live chart (the model played no part in it).
        ...(entered ? { entered: true } : {}),
        live: entered ? null : this.matchLiveModel(sport, a, d, effA, effD, drama, home),
      },
      spin: null,
      ...this.autoMatchView(st, attackerId, defenderId, { express: !entered && this.fastPlayback(st) && !important,
        instant: !!options.instant || !!entered }),
    }, () => {
      this.presentMatch();
      // A score you just typed in is shown at once: pausing for the followed team's kick-off would only hide it.
      if (this.state.autoplay && this.state.pauseFollow && !entered && [attackerId, defenderId].includes(this.state.followedId)) this.pausePlayback();
    });
    // The match's samples, committed with its kickoff.
    this.markDraw();
  }

  chooseTactic(id, options = {}) {
    const choice = this.state.tacticalChoice;
    const option = choice?.options.find(item => item.id === id);
    if (!option) return;
    this.engagement.count('decisions');
    const entry = { type: 'tactic', match: this.state.matches + 1, teamId: this.managedId(), opponentId: choice.aId === this.managedId() ? choice.dId : choice.aId,
      choice: id, expectedStrength: option.strength, variation: option.drama, options: choice.options.map(item => item.id),
      decisionMs: Math.max(0, Date.now() - choice.openedAt) };
    // One commit: a separate gate-less, match-less commit was never painted.
    this.startMatch(choice.aId, choice.dId, choice.route, id, options, { tacticalChoice: null, tacticalPreview: false,
      autoplay: choice.resumeAutoplay, decisionLedger: [...this.state.decisionLedger, entry] });
  }

  /**
   * The tactical gate's three approaches for the manager's match `attackerId` v `defenderId`, each with the manager's
   * win chance (the estimator's own seeded sample: no campaign random state).
   */
  approachOptions(st, attackerId, defenderId) {
    const a = st.teams[attackerId], d = st.teams[defenderId], managedId = this.managedId(st);
    const sport = this.sport();
    const baseDrama = UNCERTAINTY_PRESETS[st.settings.uncertainty]?.drama ?? Number(CONFIG.matchDrama);
    const home = st.settings.homeAdvantage === 'on';
    const manager = st.teams[managedId], opponent = managedId === attackerId ? d : a;
    return tacticalOptions(manager, opponent, baseDrama).map(option => {
      const params = tacticalMatchParameters({ attacker: a, defender: d, managedId, tactic: option.id, drama: baseDrama, home });
      const odds = estimateWinProbability({ sport, attacker: a, defender: d, ...params, samples: 512 });
      return { ...option, winProbability: managedId === attackerId ? odds.attacker : odds.defender };
    });
  }

  // ---------- scores entered by you (Show matches) ----------

  /** Type into the waiting match's score fields: `patch` is { a | b | pa | pb: text }, kept as digits. UI-only. */
  setResultDraft(patch) {
    this.setState(state => {
      if (!state.resultEntry) return null;
      const draft = { ...EMPTY_DRAFT, ...state.resultDraft };
      for (const [key, value] of Object.entries(patch || {})) if (Object.hasOwn(EMPTY_DRAFT, key)) draft[key] = scoreText(value);
      return { resultDraft: draft };
    });
  }

  /** What the typed scores read as for the match waiting for them (src/engine/enteredResult.js), else null. Pure. */
  enteredResult(st = this.state) {
    const entry = st.resultEntry;
    return entry ? readResult(matchSport(st.settings), st.resultDraft || EMPTY_DRAFT, entry.aId, entry.dId) : null;
  }

  /**
   * Confirm result: the typed score settles the waiting match. It shows at once (no kick-off notice, no live clock), and
   * the campaign goes on as after any match: the conquest, a manager's signing, then the next draw under autoplay.
   */
  submitResult() {
    const st = this.state, entry = st.resultEntry, result = this.enteredResult(st);
    if (!entry || result?.state !== 'ready') return;
    this.engagement.count('decisions');
    this.startMatch(entry.aId, entry.dId, entry.route || {}, undefined, { result, instant: true },
      { resultEntry: null, resultDraft: null, autoplay: !!entry.resumeAutoplay });
  }

  /**
   * Simulate: the waiting match plays on the sport's model after all. From the result form (`instant`) it is decided at
   * once, a manager's own match with the recommended approach, as the fixture's Simulate does. When Show matches
   * leaves entered scores it kicks off as any match would, a manager's own at its tactical gate.
   */
  simulateEntry({ instant = true } = {}) {
    const st = this.state, entry = st.resultEntry;
    if (!entry || !st.teams[entry.aId] || !st.teams[entry.dId]) return;
    const own = [entry.aId, entry.dId].includes(this.managedId(st));
    const tactic = own && instant ? recommendedTactic(this.approachOptions(st, entry.aId, entry.dId)) : undefined;
    this.startMatch(entry.aId, entry.dId, entry.route || {}, tactic, { simulate: true, instant },
      { resultEntry: null, resultDraft: null, autoplay: !!entry.resumeAutoplay });
  }

  /** "Enter result" (the primary while the scores are incomplete): the form on the Map, its first empty field focused. */
  focusResultEntry() {
    if (!this.state.resultEntry) return;
    const focus = () => {
      if (typeof document === 'undefined') return;
      const fields = [...document.querySelectorAll('#result-entry input:not([disabled])')];
      (fields.find(field => !field.value) || fields[0])?.focus?.();
    };
    if (this.currentView() === 'map') focus(); else this.setView('map', focus);
  }

  presentMatch(...args) { return matchM.presentMatch.apply(this, args); }

  /** The sport this campaign is being played in, under its rules (NBA rules for basketball clubs). */
  sport() {
    return matchSport(this.state.settings);
  }

  /** Patch the live (unapplied) match on the latest queued state; a settled match is never patched back to unapplied. */
  patchMatch(patch) {
    this.setState(state => (state.match && !state.match.applied ? { match: { ...state.match, ...patch } } : null));
  }

  pushEvent(e) {
    const m = this.state.match;
    if (!m || m.applied) return;
    // Several basketball runs can arrive on the same tick. React may batch
    // their callbacks, so every update must use the preceding queued score.
    this.setState(state => {
      const match = state.match;
      if (!match || match.applied || (e.tid !== match.aId && e.tid !== match.dId)) return null;
      return { match: { ...match,
        shown: match.shown.concat([e]),
        ga: match.ga + (e.tid === match.aId ? e.pts : 0),
        gd: match.gd + (e.tid === match.dId ? e.pts : 0),
      } };
    });
    const t = this.state.teams[e.tid] || {};
    this.showToast({ code: t.code || '—', txt: this.sport().formatToast(e), col: t.col || C.gold }, 1150);
  }

  /** Reveal one more penalty in a shootout. */
  pushKick(side) {
    this.setState(state => {
      const m = state.match;
      if (!m || !m.tieShown || m.applied || !['A', 'D'].includes(side)) return null;
      const kicks = m.tie?.[side];
      if (!kicks || m.tieShown[side].length >= kicks.length) return null;
      const shown = { A: m.tieShown.A.slice(), D: m.tieShown.D.slice() };
      shown[side].push(kicks[shown[side].length]);
      return { match: { ...m, tieShown: shown } };
    });
  }

  revealAll(...args) { return matchM.revealAll.apply(this, args); }

  fastForward() {
    this.engagement.count('skips');
    this.clearTimers();
    // clearTimers() also dropped the tasks that would clear the kickoff popup and the last goal toast.
    this.setState({ paused: false, pu: null, toast: null });
    this.revealAll();
  }

  finishMatch(...args) { return conqM.finishMatch.apply(this, args); }

  chooseAcquisition(index) {
    const choice = this.state.choice;
    if (!choice || !choice.candidates.some(candidate => candidate.index === index)) return;
    const candidate = choice.candidates.find(item => item.index === index);
    this.engagement.count('decisions');
    const entry = { type: 'signing', match: this.state.matches + 1, teamId: this.managedId(), choice: index,
      player: candidate.name, strengthGain: candidate.gain, attackGain: candidate.attackGain || 0, defendGain: candidate.defendGain || 0,
      optionCount: choice.candidates.length, chosenIndex: choice.candidates.indexOf(candidate),
      decisionMs: Math.max(0, Date.now() - (choice.openedAt || Date.now())) };
    // applyConquest writes `paused: false` for the winner; the clock must agree or every task it schedules would
    // sit unarmed (no-op when the clock already runs, as it does after finishMatch cleared it). A storage dialog keeps
    // its own pause and restores the clock when it closes.
    if (!this.state.storageDialog && !this.state.storageConflict) this.clock.resume();
    // One commit: a separate decision commit re-drew the pre-conquest map (and laid out its labels), never painted.
    this.applyConquest(index, { choice: null, decisionLedger: [...this.state.decisionLedger, entry],
      autoplay: choice.resumeAutoplay && !this.state.pauseFollow, view: 'map', viewSource: 'user' });
  }

  /** The highlighted signing (DEC D15): `choice.selected`, else the best lineup fit. */
  selectedCandidate(choice = this.state.choice) {
    if (!choice?.candidates?.length) return null;
    return choice.candidates.find(candidate => candidate.index === choice.selected) || choice.candidates[0];
  }

  selectAcquisition(index) {
    const choice = this.state.choice;
    if (!choice?.candidates?.some(candidate => candidate.index === index)) return;
    this.setState({ choice: { ...choice, selected: index } }, () => this.persist());
  }

  applyConquest(...args) { return conqM.applyConquest.apply(this, args); }

  // ---------- controls ----------

  step() {
    const st = this.state;
    if (st.phase !== 'playing' || st.choice || st.tacticalChoice || st.managerElimination || st.storageDialog || st.storageConflict || st.paused || st.pendingTarget
      || st.resultEntry) return;
    if (st.match && !st.match.applied) {
      this.fastForward();
      return;
    }
    if (st.spin) return;
    this.nextAction();
  }

  togglePlay() {
    if (this.state.choice || this.state.tacticalChoice || this.state.managerElimination || this.state.storageDialog || this.state.storageConflict || this.state.pendingTarget
      || this.state.resultEntry) return;
    if (this.state.autoplay) { this.pausePlayback(); return; }
    this.clock.resume();
    this.setState({ autoplay: true, paused: false }, () => {
      const st = this.state;
      if ((!st.match || st.match.applied) && !st.spin) this.after(80, () => {
        if (this.state.autoplay) this.nextAction();
      });
    });
  }

  pausePlayback() {
    if (this.state.choice || this.state.tacticalChoice || this.state.managerElimination || this.state.storageDialog || this.state.storageConflict || this.state.pendingTarget
      || this.state.resultEntry) return;
    if (this.state.paused) {
      this.clock.resume();
      this.setState({ paused: false }, () => this.persist());
      return;
    }
    this.clock.pause();
    // Pausing also ends a skip ahead, at the speed it started from.
    const skip = this.state.skipAhead;
    this.setState({ paused: true, autoplay: false, ...(skip ? { skipAhead: null, speed: skip.speed } : {}) }, () => this.persist());
  }

  followTeam(id) {
    if (id && !this.state.teams[id]) return;
    // managedId() is null once management ends; the eliminated team stays on record ("Your managed team", the save).
    const managedTeamId = this.state.managementEnded ? this.state.managedTeamId : this.managedId();
    this.setState({ managedTeamId, followedId: id || null, selected: id || this.state.selected }, () => this.persist());
  }

  viewConquest(...args) { return mapM.viewConquest.apply(this, args); }

  /** Speed 1×/2×/4× (DEC D14). A live ticker match is rescheduled at the new rate (A-12, WP-MATCH hook). */
  setSpeed(n) {
    const previous = this.state.speed;
    if (![1, 2, 4].includes(n)) return;
    // A speed picked during your match is kept after it (startMatch slowed the match to 1×), and one picked while
    // skipping ahead is the speed the skip hands back.
    this.speedRestore = null;
    if (this.state.skipAhead) this.setState(state => (state.skipAhead ? { skipAhead: { ...state.skipAhead, speed: n } } : null));
    if (n === previous) return;
    this.setState({ speed: n }, () => this.rescheduleForSpeed(previous));
  }

  // ---------- skip to my next match ----------

  /** Fast-forward presentation: the Show matches setting, or "Skip to my next match" while it runs. */
  fastPlayback(st = this.state) {
    return !!st.settings?.express || !!st.skipAhead;
  }

  /** "Skip to my next match" can start: see campaign.js skipAheadModel (the fixture block offers it on the same rule). */
  canSkipAhead(st = this.state) {
    return skipAheadModel(st, this.managedId(st))?.active === false;
  }

  /**
   * "Skip to my next match": every match without your team plays at Fast-forward pace (4×, autoplay on) until your
   * team's next decision, its tactical gate or target choice, which hands the speed and autoplay back (skipEndFields).
   */
  skipToNextMatch() {
    const st = this.state;
    if (!this.canSkipAhead(st)) return;
    this.clock.resume();
    this.setState({ skipAhead: { speed: st.speed || 1, autoplay: !!st.autoplay, from: st.matches }, speed: 4, autoplay: true, paused: false },
      () => {
        const s = this.state;
        // A match in progress is not yours (canSkipAhead): reveal it now; a draw in progress plays on into it.
        if (s.match && !s.match.applied) this.fastForward();
        else if (!s.spin) this.after(80, () => { if (this.state.autoplay) this.nextAction(); });
      });
  }

  /** Stop skipping (the fixture block's Stop): the speed and autoplay it started from come back. */
  stopSkip() {
    if (this.state.skipAhead) this.setState(this.skipEndFields());
  }

  /** The fields that end a skip, for the same setState as the decision that ends it. {} when none runs. */
  skipEndFields(st = this.state) {
    return st.skipAhead ? { skipAhead: null, speed: st.skipAhead.speed, autoplay: st.skipAhead.autoplay } : {};
  }

  /** Your match has ended (finishMatch): the speed it was slowed from returns. Idempotent. */
  restoreSpeed() {
    const speed = Number(this.speedRestore);
    this.speedRestore = null;
    if (speed > 0 && speed !== 1 && this.state.speed === 1) this.setState({ speed });
  }

  /**
   * Leaving a campaign (for setup, another campaign or a restore) hands back the speed set aside in it: a skip ahead's,
   * or the one your live match slowed to 1× from. The fields for that setState; {} when nothing was set aside.
   */
  handBackSpeed(st = this.state) {
    const speed = st.skipAhead ? st.skipAhead.speed : Number(this.speedRestore) || 0;
    this.speedRestore = null;
    return speed > 0 ? { speed } : {};
  }

  /**
   * Open the final results: the pause after the final result, or the masthead's Results when the player gets there
   * first. Either way that pause can no longer reopen them after View map.
   */
  showResults() {
    this.clock.remove(this.resultsTask);
    this.resultsTask = null;
    this.setState({ phase: 'victory', autoplay: false }, () => this.persist());
  }

  cycleSpeed() {
    const s = this.state.speed;
    this.setSpeed(s === 1 ? 2 : s === 2 ? 4 : 1);
  }

  setSetting(key, value) {
    if (this.state.phase !== 'playing') return;
    if (!['resolution', 'express', 'results'].includes(key)) return;
    if (key === 'resolution' && (this.state.spin || (this.state.match && !this.state.match.applied))) return;
    // Scores entered by you change any time (Show matches): they start at the next kick-off, and leaving them plays a
    // match waiting for its score on the model at once.
    if (key === 'results' && !['simulated', 'entered'].includes(value)) return;
    this.setState(state => ({ settings: { ...state.settings, [key]: value } }), () => {
      this.persist();
      if (key === 'results' && value === 'simulated' && this.state.resultEntry) this.simulateEntry({ instant: false });
    });
  }

  selectCountry(...args) { return turnM.selectCountry.apply(this, args); }

  /** Clicking land or a team row opens that team's Squad view (DEC D11); `tab` stays for smoke compatibility. */
  selectTeam(tid) {
    if (!this.state.teams[tid]) return;
    const origin = this.navView(this.currentView());
    // While a signing or target choice holds the screen (A-13) only the selection changes.
    const locked = !!(this.state.choice || this.state.pendingTarget);
    this.setState({ selected: tid, tab: 'squad', ...(locked ? {} : { view: 'squad', viewSource: 'user', phoneMore: false,
      ...(origin && origin !== 'squad' ? { squadReturn: origin } : {}) }) }, () => {
      if (typeof document === 'undefined') return;
      const panel = document.getElementById('view-panel-squad');
      panel?.focus?.({ preventScroll: true });
      panel?.scrollIntoView?.({ block: 'start' });
    });
  }

  showDetails() {
    this.setView('map', () => {
      if (typeof document !== 'undefined') document.getElementById('campaign-details')?.focus?.({ preventScroll: true });
    });
  }

  // ---------- v4 view router ----------

  /** Plain, render-safe context shared by every view-model builder (PLAN §3.3). Never touches the DOM or `this.rng`. */
  viewContext(st = this.state) {
    const managedId = st.settings ? this.managedId(st) : null;
    const followedId = st.teams?.[st.followedId] ? st.followedId : null;
    return {
      board: this.geo ? this.board(st) : null, geo: this.geo || null, displayGeo: this.displayGeo || null,
      sport: matchSport(st.settings), managedId: managedId || null, followedId,
      perspectiveId: managedId || followedId || null,
      drama: UNCERTAINTY_PRESETS[st.settings?.uncertainty]?.drama ?? Number(CONFIG.matchDrama),
      homeAdvantage: st.settings?.homeAdvantage === 'on',
      displayRound: displayRound(st), totalTeams: this.teamCount(st.teams),
      labelGeometry: this.labelGeometry || [], viewFocus: this.viewFocus || null, cache: this.vmCache,
      // A country map's section names (null on the world map), so pure view-models name sections without the loader.
      sectionNames: this.domesticMap()?.sectionNames || null,
      // The colours the map gives the empires on this board, which the key and the ledger show too (mapPalette).
      palette: this.mapPalette(st),
    };
  }

  /** How many teams `teams` holds, counted once per teams object (every view-model builder asks, every render). */
  teamCount(teams) {
    if (this.countedTeams !== teams) {
      this.countedTeams = teams;
      this.teamTotal = Object.keys(teams || {}).length;
    }
    return this.teamTotal;
  }

  /** The effective view (DEC D11): setup, the signing screen and the target choice override the chosen view. */
  currentView(st = this.state) {
    if (st.phase === 'loading' || st.phase === 'setup') return 'setup';
    if (st.choice) return 'conquest';
    if (st.pendingTarget) return 'map';
    return VIEWS.includes(st.view) ? st.view : 'map';
  }

  /** The nav entry a view highlights: the conquest screen belongs to Map; setup has none. */
  navView(view) {
    if (view === 'conquest') return 'map';
    if (view === 'setup') return null;
    return view;
  }

  setView(view, callback) {
    const st = this.state;
    if (!VIEWS.includes(view)) return;
    if ((st.choice || st.pendingTarget) && view !== 'map') return; // A-13: the decision holds the screen.
    // Board C1: a Squad opened from the nav has no origin to go back to (re-selecting Squad keeps the current one).
    this.setState({ view, viewSource: 'user', phoneMore: false,
      ...(view === 'squad' && st.view !== 'squad' ? { squadReturn: null } : {}) }, callback);
  }

  /** Back from a squad to the screen that opened it, with focus on that team's row (or the Chronicle's history row). */
  squadBack() {
    const origin = this.state.squadReturn || 'map';
    const selected = this.state.selected;
    this.setView(origin, () => {
      if (typeof document === 'undefined') return;
      const escaped = String(selected ?? '').replace(/["\\]/g, '\\$&');
      const row = selected != null ? document.querySelector(`#view-panel-${origin} [data-team-id="${escaped}"]`) : null;
      // The Chronicle has no team-row hook: return to the selected history entry instead of the panel.
      const historyRow = !row && origin === 'chronicle'
        ? document.querySelector('#view-panel-chronicle .fi-history-list [aria-pressed="true"]') : null;
      (row || historyRow || document.getElementById(origin === 'map' ? 'campaign-details' : `view-panel-${origin}`))?.focus?.({ preventScroll: true });
    });
  }

  /** The one primary action (DEC D13) shown by the masthead and the phone bar and run by Space. Pure. */
  primaryAction(st = this.state) {
    if (st.phase !== 'playing' || st.storageDialog || st.storageConflict || st.exportText || st.managerElimination) return null;
    if (st.aliveIds.length <= 1) return { id: 'results', label: 'Results', run: () => this.showResults() };
    if (st.pendingTarget) {
      const target = st.teams[st.pendingTarget.selectedId];
      return { id: 'attack', label: `Attack ${target?.name || 'target'}`, disabled: !target, run: () => this.confirmTarget() };
    }
    if (st.choice) {
      const candidate = this.selectedCandidate(st.choice);
      return { id: 'sign', label: `Sign ${candidate?.name || 'player'}`, mastLabel: 'Sign player', disabled: !candidate,
        run: () => this.chooseAcquisition(this.selectedCandidate()?.index) };
    }
    if (st.resultEntry) {
      // Confirm once the typed score is a result; until then the primary takes you to the form.
      return this.enteredResult(st)?.state === 'ready'
        ? { id: 'submit-result', label: 'Confirm result', mastLabel: 'Confirm', run: () => this.submitResult() }
        : { id: 'enter-result', label: 'Enter result', run: () => this.focusResultEntry() };
    }
    if (st.tacticalChoice) return { id: 'kickoff', label: 'Continue', run: () => this.chooseTactic(recommendedTactic(st.tacticalChoice.options)) };
    if (st.autoplay) return { id: 'pause', label: 'Pause', run: () => this.togglePlay() };
    // DEC D13: a spectator's primary is Pause / Play campaign. Play also resumes a paused clock (togglePlay), so
    // Pause then Play keeps the campaign running; a bare Resume would unpause with autoplay off and stop after this match.
    if (!this.managedId(st)) return { id: 'play', label: 'Play campaign', run: () => this.togglePlay() };
    if (st.paused) return { id: 'resume', label: 'Resume', run: () => this.pausePlayback() };
    if (st.spin) return { id: 'drawing', label: 'Continue', disabled: true, run: () => {} };
    if (st.match && !st.match.applied) return { id: 'finish', label: 'Finish match', run: () => this.step() };
    return { id: 'continue', label: 'Continue', run: () => this.step() };
  }

  runPrimary() {
    const action = this.primaryAction();
    if (action && !action.disabled) action.run();
  }

  /** Space runs the primary action (A-8); focused controls keep their native Space. */
  handleKeyDown = event => {
    if (event.key !== ' ' || event.repeat || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    if (typeof document !== 'undefined' && document.querySelector('[aria-modal="true"]')) return;
    const target = event.target;
    const closest = selector => (typeof target?.closest === 'function' ? target.closest(selector) : null);
    if (!closest('[data-space-primary] [role=radio]') && closest(SPACE_IGNORE)) return;
    const action = this.primaryAction();
    if (!action || action.disabled) return;
    event.preventDefault();
    action.run();
  };

  /** Phone primary bar right text (RM §2.9): the round, the live minute or the selected signing's gain. */
  phoneBarModel() {
    const st = this.state;
    if (st.choice) {
      const candidate = this.selectedCandidate(st.choice);
      return { right: candidate ? signedDelta(candidate.gain).text : null, rightKind: candidate ? 'gain' : null, minuteFallback: 0 };
    }
    const m = st.match;
    // The bar floors the live minute at the last revealed event, as the Match view and the compact card do.
    if (m && !m.done && !m.applied) {
      return { right: null, rightKind: 'minute', minuteFallback: (m.shown || []).reduce((most, e) => Math.max(most, Number(e?.m) || 0), 0) };
    }
    const round = roman(displayRound(st));
    return { right: round ? `Round ${round}` : null, rightKind: round ? 'round' : null, minuteFallback: 0 };
  }

  /**
   * Phone bar Auto and speed (PhoneBar `playback`) while the campaign runs and nothing waits on a decision. Auto only
   * for a manager: a spectator's primary already plays and pauses the campaign. → { autoplay, speed, showAutoplay } | null
   */
  phonePlaybackModel() {
    const st = this.state;
    if (st.phase !== 'playing' || st.aliveIds.length <= 1) return null;
    if (st.choice || st.tacticalChoice || st.pendingTarget || st.managerElimination || st.resultEntry) return null;
    return { autoplay: !!st.autoplay, speed: st.speed || 1, showAutoplay: !!this.managedId(st) };
  }

  setPauseFollow(value) {
    this.setState({ pauseFollow: !!value }, () => this.persist());
  }

  togglePhoneSheet() {
    this.setState(state => ({ phoneSheet: state.phoneSheet === 'expanded' ? 'collapsed' : 'expanded' }));
  }

  togglePhoneMore() {
    this.setState(state => ({ phoneMore: !state.phoneMore }));
  }

  /** Your match: the managed team plays in it, or, while spectating, the followed team does. */
  ownMatch(st, attackerId, defenderId) {
    const managedId = this.managedId(st);
    const ids = [attackerId, defenderId];
    return managedId ? ids.includes(managedId) : !!st.followedId && ids.includes(st.followedId);
  }

  /**
   * DEC D11: a live kickoff of your match (ownMatch; Fast-forward plays it live too) switches the Map to the Match
   * view; returns the fields for the same setState. Never for "simulate the result" (instant) or Final score only.
   */
  autoMatchView(st, attackerId, defenderId, { express = false, instant = false } = {}) {
    const live = st.settings?.express || st.settings?.resolution === 'ticker';
    if (!live || express || instant || st.view !== 'map') return {};
    return this.ownMatch(st, attackerId, defenderId) ? { view: 'match', viewSource: 'auto' } : {};
  }

  /** DEC D10: the tactical gate no longer opens its dialog by itself; "Match preview" opens it. */
  openMatchPreview() {
    if (this.state.tacticalChoice) this.setState({ tacticalPreview: true });
  }

  closeMatchPreview() {
    if (this.state.tacticalPreview) this.setState({ tacticalPreview: false });
  }

  /** "or simulate the result": kick off with the recommended approach and reveal this match instantly. */
  simulateResult() {
    const choice = this.state.tacticalChoice;
    if (choice) this.chooseTactic(recommendedTactic(choice.options), { instant: true });
  }

  mastheadModel() {
    return buildMasthead(this.state, this.viewContext());
  }

  mapAnchors() {
    return [...(this.targetAnchors() || []), ...(this.conquestAnchors() || [])];
  }

  // ---------- module delegates (bodies in src/app/*Methods.jsx; owners per PLAN §4.10) ----------

  // map (WP-MAP)
  mapMeId(...args) { return mapM.mapMeId.apply(this, args); }
  mapOpponentId(...args) { return mapM.mapOpponentId.apply(this, args); }
  mapOwnership(...args) { return mapM.mapOwnership.apply(this, args); }
  mapAttack(...args) { return mapM.mapAttack.apply(this, args); }
  mapSpin(...args) { return mapM.mapSpin.apply(this, args); }
  mapConquestIds(...args) { return mapM.mapConquestIds.apply(this, args); }
  mapInitialFocus(...args) { return mapM.mapInitialFocus.apply(this, args); }
  mapNearFocus(...args) { return mapM.mapNearFocus.apply(this, args); }
  mapProps(...args) { return mapM.mapProps.apply(this, args); }

  // column (WP-COL)
  columnModel(...args) { return colM.columnModel.apply(this, args); }
  mapOverlaysModel(...args) { return colM.mapOverlaysModel.apply(this, args); }
  tickerModel(...args) { return colM.tickerModel.apply(this, args); }

  // match (WP-MATCH)
  matchLiveModel(...args) { return matchM.matchLiveModel.apply(this, args); }
  rescheduleForSpeed(...args) { return matchM.rescheduleForSpeed.apply(this, args); }
  startMinuteClock(...args) { return matchM.startMinuteClock.apply(this, args); }
  stopMinuteClock(...args) { return matchM.stopMinuteClock.apply(this, args); }
  liveMatchModel(...args) { return matchM.liveMatchModel.apply(this, args); }

  // squad (WP-SQUAD)
  squadModel(...args) { return squadM.squadModel.apply(this, args); }

  // conquest (WP-CONQ)
  conquestPreview(...args) { return conqM.conquestPreview.apply(this, args); }
  conquestModel(...args) { return conqM.conquestModel.apply(this, args); }
  eliminationModel(...args) { return conqM.eliminationModel.apply(this, args); }
  conquestAnchors(...args) { return conqM.conquestAnchors.apply(this, args); }
  conquestFocus(...args) { return conqM.conquestFocus.apply(this, args); }

  // turns (WP-TURN)
  launchRules(...args) { return turnM.launchRules.apply(this, args); }
  playerTargets(...args) { return turnM.playerTargets.apply(this, args); }
  beginTurn(...args) { return turnM.beginTurn.apply(this, args); }
  openTargetChoice(...args) { return turnM.openTargetChoice.apply(this, args); }
  selectTarget(...args) { return turnM.selectTarget.apply(this, args); }
  hoverTarget(...args) { return turnM.hoverTarget.apply(this, args); }
  confirmTarget(...args) { return turnM.confirmTarget.apply(this, args); }
  turnStripModel(...args) { return turnM.turnStripModel.apply(this, args); }
  reachModel(...args) { return turnM.reachModel.apply(this, args); }
  targetPanelModel(...args) { return turnM.targetPanelModel.apply(this, args); }
  spectatorPanelModel(...args) { return turnM.spectatorPanelModel.apply(this, args); }
  targetAnchors(...args) { return turnM.targetAnchors.apply(this, args); }

  // ledger (WP-LEDGER)
  ledgerModel(...args) { return ledgerM.ledgerModel.apply(this, args); }
  chronicleModel(...args) { return ledgerM.chronicleModel.apply(this, args); }
  matchPreviewModel(...args) { return ledgerM.matchPreviewModel.apply(this, args); }

  // ---------- pointer readouts ----------

  handleMapMove = event => mapM.handleMapMove.call(this, event);

  // ---------- derived view models ----------

  mapFlags(...args) { return mapM.mapFlags.apply(this, args); }
  queueFlagWarmup(...args) { return mapM.queueFlagWarmup.apply(this, args); }
  stopFlagWarmup(...args) { return mapM.stopFlagWarmup.apply(this, args); }

  setupMapFlags(...args) { return mapM.setupMapFlags.apply(this, args); }

  mapCountries(...args) { return mapM.mapCountries.apply(this, args); }

  mapLabels(...args) { return mapM.mapLabels.apply(this, args); }

  mapClaims(...args) { return mapM.mapClaims.apply(this, args); }

  mapPalette(...args) { return mapM.mapPalette.apply(this, args); }

  setupBoardPalette(...args) { return mapM.setupBoardPalette.apply(this, args); }

  mapHomes(...args) { return mapM.mapHomes.apply(this, args); }

  tooltip(...args) { return mapM.tooltip.apply(this, args); }

  matchCard(...args) { return matchM.matchCard.apply(this, args); }

  idleText(...args) { return colM.idleText.apply(this, args); }

  powerTable(...args) { return ledgerM.powerTable.apply(this, args); }

  victoryPanel(...args) { return ledgerM.victoryPanel.apply(this, args); }

  renderPopup(...args) { return conqM.renderPopup.apply(this, args); }

  render() {
    const st = this.state;
    const playing = st.phase === 'playing' || st.phase === 'victory';
    const ctx = this.viewContext();
    const view = this.currentView();                     // 'setup'|'map'|'conquest'|'squad'|'match'|'ledger'|'chronicle'
    const primary = this.primaryAction();                // {id,label,mastLabel?,disabled?,run}|null — pure
    const scopeName = this.scopeName();
    const sport = getSport(playing ? st.settings.sport : st.setup.sport);
    // The live minute under the campaign's rules (an earlier ice hockey season's overtime periods), else the sport's.
    const clockSport = playing ? this.sport() : sport;
    const victory = st.phase === 'victory' ? this.victoryPanel() : null;
    const { countries, flagPatterns } = this.mapCountries();
    const completed = playing && st.aliveIds.length <= 1;
    const liveMatch = !!st.match && !st.match.applied;
    const mapVisible = view === 'setup' || view === 'map' || view === 'conquest';
    const playbackState = completed ? 'Completed' : st.pendingTarget ? 'Choose a target'
      : st.resultEntry ? 'Enter the result' : st.tacticalChoice ? 'Choose an approach' : st.choice ? 'Choose a signing' : st.managerElimination ? 'Your campaign ended'
      : st.paused ? st.spin ? 'Draw paused' : liveMatch ? 'Match paused' : 'Paused'
      : st.spin ? 'Drawing' : st.match && !st.match.done ? 'Live' : st.match?.done ? 'Full time' : 'Ready';
    const currentCard = this.matchCard();
    // A country map (setup preview or campaign) has no world oceans to name.
    const domesticMap = !!this.domesticId;
    const oceanLabels = !playing && this.geo && !domesticMap ? [
      ['Pacific Ocean', -135, -5], ['Atlantic Ocean', -30, 0], ['Indian Ocean', 76, -25],
    ].map(([text, lon, lat]) => {
      const [x, y] = this.planePoint(lon, lat);
      const { s, tx, ty } = this.geo.fit;
      return { text, x: x * s + tx, y: y * s + ty };
    }) : [];
    const playback = { speed: st.speed, autoplay: st.autoplay, completed, paused: st.paused, live: liveMatch || !!st.spin,
      busy: !!st.spin || !!st.choice || !!st.tacticalChoice || !!st.managerElimination || !!st.storageDialog || !!st.pendingTarget || !!st.resultEntry,
      stepLabel: st.spin ? 'Drawing match…' : liveMatch ? 'Finish match' : 'Next match', stateLabel: playbackState,
      summary: currentCard ? { text: `${currentCard.a.code} ${currentCard.a.score}–${currentCard.b.score} ${currentCard.b.code}`,
        label: `${currentCard.a.name} ${currentCard.a.score}, ${currentCard.b.name} ${currentCard.b.score}` } : null,
      onSpeed: () => this.cycleSpeed(), onStep: () => this.step(), onPlay: () => this.togglePlay(), onPause: () => this.pausePlayback() };
    const settingsProps = {                              // shared by the masthead popover and the phone More sheet (A-10)
      confirmNew: st.confirmNew, completed,
      // Exactly when setSetting refuses a `resolution` change: a draw in progress or an unapplied match.
      busy: liveMatch || !!st.spin,
      onNew: () => this.newCampaign(), onCancelNew: () => this.setState({ confirmNew: false }),
      saveStatus: st.saveStatus, onExport: () => this.exportProgress(), onImport: file => this.importProgress(file),
      onResults: () => this.showResults(), seed: st.seed, settings: st.settings,
      onSetting: (key, value) => this.setSetting(key, value), managementEnded: st.managementEnded,
      managedName: st.teams?.[st.managedTeamId]?.name || null,
      onManageSaves: () => this.openStorageDialog('slots') };
    const matchCardNode = currentCard ? <MatchCard {...currentCard} variant="compact" minuteStore={this.minuteStore} clockSport={clockSport}
      eventsRef={this.eventsRef} onViewConquest={result => this.viewConquest(result)} onSelectTeam={id => this.selectTeam(id)} /> : null;
    // The season every crest on screen is drawn for (src/data/crests.js): the campaign's, or the one chosen in setup.
    const seasonYear = (playing ? st.settings.dataYear : st.phase === 'setup' ? sportOf(st.setup)?.dataYear : null) ?? null;
    return (
      <SeasonYear.Provider value={seasonYear}>
      <div className={`app-shell${playing ? ' has-campaign' : ''}`} data-view={view} data-role={ctx.managedId ? 'manager' : 'spectator'}>
        <CommandBar
          show={playing} sportName={sport.name} layerName={st.settings.layer === 'clubs' ? 'Clubs' : 'Nations'}
          scopeName={scopeName} round={st.round} alive={st.aliveIds.length} {...settingsProps}
          view={this.navView(view)} navLocked={!!st.choice || !!st.pendingTarget} onView={v => this.setView(v)}
          primary={primary} onPrimary={() => this.runPrimary()}
          masthead={playing ? this.mastheadModel() : null}
          playback={playing ? <PlaybackBar variant="masthead" showStep={!ctx.managedId} {...playback} /> : null}
        />
        {playing && <TurnStrip {...this.turnStripModel()} />}
        {/* Behind the opaque setup wizard the map stays mounted but out of the tab order and the accessibility tree.
            React 18 has no boolean `inert` prop, so the attribute is passed as an empty string. */}
        <main className="campaign-layout" data-view={view} {...(view === 'setup' ? { inert: '' } : {})}>
          <WorldMap
            countries={countries} flagPatterns={flagPatterns}
            graticule={this.geo ? this.geo.graticule : { d: '', labels: [] }}
            homes={this.mapHomes(playing)} battleMarks={[]}
            labels={this.mapLabels(playing)} labelGeometry={this.labelGeometry} ownership={this.mapOwnership()}
            oceanLabels={oceanLabels} attack={this.mapAttack()} spin={this.mapSpin()}
            conquestIds={this.mapConquestIds()} followedId={st.followedId} paused={st.paused} selectedId={st.selected}
            onShowDetails={() => this.showDetails()} focusBounds={st.focusBounds} focusKey={st.focusKey} focusLayout={st.focusLayout}
            tooltip={this.tooltip(playing)} kmPerUnit={0} legend={null} title={null}
            backdrop={this.backdrop} showAllHomes={domesticMap} claims={this.mapClaims(playing)}
            viewResetKey={this.viewResetKey} initialFocus={this.mapInitialFocus()} nearFocus={this.mapNearFocus()}
            playing={playing} mapMode={st.mapMode} onMapMode={mapMode => this.setState({ mapMode })}
            meId={this.mapMeId()} opponentId={this.mapOpponentId()} reach={this.reachModel()}
            hidden={!mapVisible} wholeMap={st.wholeMap} onWholeMap={() => this.setState({ wholeMap: !st.wholeMap })}
            anchors={playing ? this.mapAnchors() : []}
            mapRef={this.mapRef} svgRef={this.svgRef} tipRef={this.tipRef} coordRef={this.coordRef}
            onPointerMove={this.handleMapMove} onPointerLeave={() => this.setState({ hoverCid: null })}
            {...this.mapProps()}
          >
            {playing && <MapOverlays {...this.mapOverlaysModel()} />}
            {st.toast && <Toast code={st.toast.code} text={st.toast.txt} color={st.toast.col} />}
            {this.renderPopup()}
          </WorldMap>
          {playing && view === 'map' && <CampaignColumn
            {...this.columnModel()}
            matchCard={matchCardNode}
            targetPanel={st.pendingTarget ? <TargetPanel {...this.targetPanelModel()} onSelect={id => this.selectTarget(id)}
              onHover={id => this.hoverTarget(id)} onConfirm={() => this.confirmTarget()} /> : null}
            spectatorPanel={!ctx.managedId ? <SpectatorPanel {...this.spectatorPanelModel()} matchCard={matchCardNode}
              onFollow={id => this.followTeam(id)} onPauseFollow={value => this.setPauseFollow(value)}
              onToggleAutoplay={() => this.togglePlay()} onSpeed={n => this.setSpeed(n)} /> : null}
            resultPanel={st.resultEntry ? <ResultEntry {...buildResultEntry(st, ctx)} onDraft={patch => this.setResultDraft(patch)}
              onSubmit={() => this.submitResult()} onSimulate={() => this.simulateEntry()} /> : null}
            onPreview={() => this.openMatchPreview()} onSimulate={() => this.simulateResult()}
            onSkip={() => this.skipToNextMatch()} onStopSkip={() => this.stopSkip()}
            onToggleSheet={() => this.togglePhoneSheet()} onOpenChronicle={st.choice || st.pendingTarget ? undefined : () => this.setView('chronicle')}
            onSelectTeam={id => this.selectTeam(id)} />}
          {playing && view === 'conquest' && <ConquestScreen {...this.conquestModel()}
            onSelect={index => this.selectAcquisition(index)}
            onConfirm={() => this.chooseAcquisition(this.selectedCandidate(st.choice)?.index)} />}
          {playing && view === 'squad' && <SquadScreen {...this.squadModel()}
            onFollow={id => this.followTeam(id)} onBack={() => this.squadBack()} onSelectTeam={id => this.selectTeam(id)} />}
          {playing && view === 'match' && <MatchScreen {...this.liveMatchModel()} minuteStore={this.minuteStore}
            speed={st.speed} paused={st.paused} onSpeed={n => this.setSpeed(n)} onPause={() => this.pausePlayback()}
            onSelectTeam={id => this.selectTeam(id)} />}
          {playing && view === 'ledger' && <LedgerScreen {...this.ledgerModel()} selectedTeamId={st.selected}
            onSelectTeam={id => this.selectTeam(id)} />}
          {playing && view === 'chronicle' && <ChronicleScreen {...this.chronicleModel()}
            selectedHistory={st.history.find(entry => entry.id === st.selectedHistoryId)} historyFilter={st.historyFilter}
            onHistorySelect={id => this.setState({ selectedHistoryId: id }, () => this.persist())}
            onHistoryFilter={value => this.setState({ historyFilter: value }, () => this.persist())}
            onViewConquest={result => this.viewConquest(result)} onSelectTeam={id => this.selectTeam(id)} />}
          {playing && view === 'map' && <Ticker {...this.tickerModel()} />}
        </main>
        {playing && <PhoneBar primary={primary} {...this.phoneBarModel()} minuteStore={this.minuteStore} clockSport={clockSport} onPrimary={() => this.runPrimary()}
          playback={this.phonePlaybackModel()} onAutoplay={() => this.togglePlay()} onSpeed={() => this.cycleSpeed()}
          skip={this.canSkipAhead()} onSkip={() => this.skipToNextMatch()} />}
        {playing && <PhoneTabBar active={this.navView(view)} hidden={view === 'conquest'} locked={!!st.choice || !!st.pendingTarget}
          moreOpen={st.phoneMore} onView={v => this.setView(v)} onMore={() => this.togglePhoneMore()} />}
        {playing && st.phoneMore && <PhoneMoreSheet onClose={() => this.togglePhoneMore()} locked={!!st.choice || !!st.pendingTarget}
          onChronicle={() => this.setView('chronicle', () => {
            if (typeof document !== 'undefined') document.getElementById('view-panel-chronicle')?.focus?.({ preventScroll: true });
          })}
          settings={<SettingsPanel {...settingsProps} idPrefix="sheet-" />}
          playback={<PlaybackBar variant="sheet" id="campaign-playback-sheet" showStep={!ctx.managedId} {...playback} />} />}
        {st.phase === 'setup' && <SetupOverlay
          setup={st.setup} hasSave={st.hasSave} managerTeams={this.setupTeams()} domestic={this.domesticStatus()}
          theatreMap={this.setupMapPreview()}
          mapMode={st.setupMapMode} onMapMode={setupMapMode => this.setState({ setupMapMode })}
          mapFlags={st.setupMapMode === 'flags' ? this.setupMapFlags() : null}
          season={this.seasonStatus()} sportLoad={this.sportStatus()}
          savedText={st.savedMeta ? (st.savedMeta.round ? 'Round ' + st.savedMeta.round : 'Before the first match') + ' · ' + this.savedProgress(st.savedMeta) + ' · ' + this.scopeName(st.savedMeta.settings)
            + (st.savedMeta.settings?.dataSeason ? ' · ' + st.savedMeta.settings.dataSeason : '') : ''}
          onResume={() => this.resume()} onDiscard={() => this.discardSave()}
          onPick={(key, value) => this.pickSetup(key, value)}
          onStart={() => this.launchCampaign()} launching={st.launching} restoring={!!st.restoring}
          saveStatus={st.saveStatus} onExport={() => this.exportProgress()} onImport={file => this.importProgress(file)}
          onManageSaves={() => this.openStorageDialog('slots')}
          onCancel={st.hasSave ? () => this.resume() : undefined}
          initialStep={st.setupStep} suggestTeam={st.setupSuggest !== false}
          // Sharing (README §Sharing a campaign): the link names the seed this setup launches, even with a blank field.
          challenge={st.challenge} challengeLink={challengeUrl(this.pageBase, st.setup, this.setupSeed(st.setup))}
        />}
        {victory && !st.storageDialog && !st.exportText && !st.managerElimination && <VictoryOverlay {...victory} positionColors={sport.positionColors}
          // "View map" (and close): the final's automatic switch to the Match view is otherwise never undone.
          onClose={() => this.setState({ phase: 'playing', view: 'map', viewSource: 'user' })}
          onNew={() => this.openSetup()}
          challengeLink={challengeUrl(this.pageBase, st.initialSettings || st.settings, st.seed)}
          onPrepareImage={() => { this.shareImageFile(); }} onShareImage={() => this.shareResultImage()}
        />}
        {st.tacticalChoice && st.tacticalPreview && !st.storageDialog && !st.exportText && <TacticalChoice choice={st.tacticalChoice}
          preview={this.matchPreviewModel()} onSimulate={() => this.simulateResult()}
          onChoose={id => this.chooseTactic(id)} onClose={() => this.closeMatchPreview()} />}
        {st.managerElimination && !st.storageDialog && !st.exportText && <ManagerElimination result={st.managerElimination}
          model={this.eliminationModel()} onSpectate={() => this.continueAsSpectator()} onRetry={() => this.retryManager()}
          onNewDraw={() => this.retryManager({ newDraw: true })} onAnotherTeam={() => this.chooseAnotherTeam()} />}
        {st.storageDialog && !st.exportText && <CampaignStorageDialog key={st.storageDialog.mode} {...st.storageDialog}
          activeId={st.campaignId} campaigns={listCampaigns()} onClose={() => this.closeStorageDialog()}
          busy={st.restoring?.message || null} lockedId={playing ? st.campaignId : null}
          onDelete={id => this.deleteSavedCampaign(id)}
          onConfirmImport={name => this.continueSaved(st.storageDialog.campaign, true, name)}
          onExportCurrent={st.hasSave ? () => this.exportProgress() : undefined}
          onLoad={id => this.openSavedCampaign(id)}
          onRename={(id, name) => this.renameSavedCampaign(id, name)}
          // In setup the fork copies the quick-resume save; the outgoing campaign's teams may outlive a cleared one.
          onFork={(st.phase === 'setup' ? this.saved : Object.keys(st.teams).length) ? name => this.continueSaved(st.phase === 'setup' ? this.saved
            : { ...st, rngState: this.committedRngState(), metrics: { ...st.metrics, engagement: this.engagement.snapshot() } }, true, name) : undefined}
          onReload={() => this.continueSaved(st.storageDialog.campaign)}
          onRestoreBackup={() => this.continueSaved(st.storageDialog.backup, true, `${st.storageDialog.backup.campaignName || 'Campaign'} recovered`)}
          onExportRaw={st.storageDialog.raw ? () => this.setState({ exportText: st.storageDialog.raw, exportFilename: 'imperialism-damaged-save.json' }) : undefined}
        />}
        {st.exportText && <ExportCheckpoint text={st.exportText} filename={st.exportFilename}
          onDownload={() => this.downloadProgress()} onClose={() => this.setState({ exportText: null })} />}
        <UpdatePrompt campaign={playing} />
        {st.phase === 'loading' && <div className="loading-screen" role={st.err ? 'alert' : 'status'}>
          <span>{st.err || 'Opening the atlas…'}</span>
          {st.err && <button className="button" onClick={() => { this.setState({ err: null, errReload: false }); this.boot(); }}>Try again</button>}
          {st.err && st.errReload && <button className="button" onClick={reloadPage}>Reload</button>}
        </div>}
      </div>
      </SeasonYear.Provider>
    );
  }
}
