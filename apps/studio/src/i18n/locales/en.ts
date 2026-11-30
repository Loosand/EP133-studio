import type { ModuleId, ViewId } from "@/stores/layout-store";
import { enNotifications } from "./notifications";

export interface HoverTipContent {
  title: string;
  body: string;
  shortcut?: string;
  hardwareRef?: string;
}

export interface TermTipContent {
  title: string;
  body: string;
  hardwareRef?: string;
}

export interface GuideStep {
  step: string;
  text: string;
}

export type Ep133ControlId =
  | "volume"
  | "sound"
  | "main"
  | "tempo"
  | "knobX"
  | "knobY"
  | "keys"
  | "fader"
  | "faderSlider"
  | "shift"
  | "group"
  | "pad"
  | "sample"
  | "timing"
  | "fx"
  | "erase"
  | "minus"
  | "plus"
  | "record"
  | "play";

export interface Ep133ControlDoc {
  title: string;
  body: string;
  combo?: string;
  studio?: string;
}

export interface Messages {
  notifications: typeof enNotifications;
  meta: {
    id: string;
    label: string;
    shortLabel: string;
  };
  nav: {
    beat: string;
    song: string;
    sounds: string;
    device: string;
    learn: string;
    workspaceViews: string;
  };
  topbar: {
    playPattern: string;
    playSong: string;
    stop: string;
    stopAria: string;
    loop: string;
    loopAria: string;
    focus: string;
    focusAria: string;
    browserSound: string;
    browserSoundAria: string;
    sampleBank: string;
    sampleBankAria: string;
    remoteMcp: string;
    remoteMcpAria: string;
    log: string;
    logAria: string;
    layout: string;
    layoutAria: string;
    beginnerMode: string;
    proMode: string;
    modeAria: string;
    guideAria: string;
    languageAria: string;
    languageGroup: string;
    transportAria: string;
    layoutEdit: string;
    hidden: string;
    layoutHint: string;
    resetView: string;
    done: string;
  };
  nowPlaying: {
    idle: string;
    queuedPrefix: string;
    bar: string;
    beat: string;
  };
  connection: {
    serverOffline: string;
    connectedFallback: string;
    noDevice: string;
    portsGroup: string;
    noPorts: string;
    autoConnect: string;
    simulator: string;
    disconnect: string;
    refreshState: string;
  };
  liveStrip: {
    listen: string;
    stop: string;
    idle: string;
    deviceFallback: string;
    errorFallback: string;
  };
  log: {
    title: string;
    description: string;
    openInEditor: string;
    closeAria: string;
    empty: string;
  };
  modules: Record<ModuleId, { title: string; subtitle: string }>;
  guides: {
    beginnerBadge: string;
    openGuideBtn: string;
    stepsToggle: string;
    switchToPro: string;
    views: Record<ViewId, { title: string; steps: readonly [GuideStep, GuideStep, GuideStep] }>;
  };
  beat: {
    patternNamePlaceholder: string;
    patternNameAria: string;
    save: string;
    new: string;
    undoAria: string;
    redoAria: string;
    play: string;
    stop: string;
    midi: string;
    xml: string;
    tabGrid: string;
    tabScore: string;
    tabText: string;
    bpm: string;
    swing: string;
    swingOff: string;
    grid: string;
    bars: string;
    decreaseBarsAria: string;
    increaseBarsAria: string;
    brush: string;
    velocityMenuLabel: string;
    exportMenuLabel: string;
    brushes: Record<string, { label: string; title: string }>;
    keyButton: string;
    keyShortcuts: string;
    keyDetails: {
      hit: string;
      accent: string;
      ghost: string;
      level: string;
      hold: string;
      rest: string;
    };
    noTracks: string;
    trackHeader: string;
    notesLabel: string;
    notesPlaceholder: string;
    addTrack: string;
    addButton: string;
    groupKitNames: string;
    groupPads: string;
    groupChannels: string;
    filterPlaceholder: string;
    filterAria: string;
    patternsCount: string;
    emptyPatterns: string;
    noMatchPatterns: string;
    barUnit: string;
    barsUnit: string;
    badParse: string;
    confirmDelete: string;
    scoreWaiting: string;
    scoreLegendNote: string;
  };
  song: {
    openSongPrefix: string;
    noSavedSongs: string;
    songNamePlaceholder: string;
    save: string;
    delete: string;
    confirmDelete: string;
    new: string;
    arrangeHint: string;
    cornerLabel: string;
    emptySectionDetail: string;
    cantPlaySection: string;
    dropPatternHere: string;
    emptyState: string;
    playSong: string;
    stop: string;
    loop: string;
    asText: string;
    asTextPlaceholder: string;
    activeTimeline: string;
    sectionWord: string;
    sectionsWord: string;
    downloadMidi: string;
    downloadMusicXml: string;
    exportEmptyHint: string;
    savedSongs: string;
    noSavedSongsList: string;
  };
  sounds: {
    project: string;
    readAll: string;
    reading: string;
    groupPrefix: string;
    bankMap: string;
    empty: string;
    emptyPad: string;
    hit: string;
    read: string;
    soundSlot: string;
    midiChannel: string;
    channelNone: string;
    playMode: string;
    level: string;
    pan: string;
    atk: string;
    rel: string;
    selectPadHint: string;
    undo: string;
    apply: string;
    writing: string;
    startFrom: string;
    startNewGroup: string;
    emptyDesign: string;
    presetsPrefix: string;
    savedGroup: string;
    designNamePlaceholder: string;
    designNameAria: string;
    save: string;
    delete: string;
    tabDesign: string;
    tabSample: string;
    tabKit: string;
    tabHints: {
      design: string;
      sample: string;
      kit: string;
    };
    loadingDesigner: string;
    play: string;
    hold: string;
    stop: string;
    outputComputer: string;
    varyBtn: string;
    varying: string;
    amt: string;
    keep: string;
    locks: Record<string, string>;
    useVariation: string;
    morphTo: string;
    morphBtn: string;
    targetSlot: string;
    targetSlotAuto: string;
    uploadDevice: string;
    uploading: string;
    nextFreeSlot: string;
    facts: Record<string, string>;
    unpitched: string;
    stereo: string;
    mono: string;
    layersHeader: string;
    addLayer: string;
    solo: string;
    engine: string;
    source: string;
    effectsHeader: string;
    addEffect: string;
    sampleDeviceHeader: string;
    sampleCard: string;
    onDeviceCard: string;
    rootNote: string;
    rootAuto: string;
    rootNone: string;
    stereoNote: string;
    controlGroups: Record<string, string>;
    controlLabels: Record<string, string>;
    engineLabels: Record<string, string>;
    effectLabels: Record<string, string>;
    recordEp133: string;
    recordMic: string;
    recordTab: string;
    stopRec: string;
    loadFile: string;
    currentPattern: string;
    bounce: string;
    bouncing: string;
    sourcesHeader: string;
    noSources: string;
    noSourceSelected: string;
    trimSel: string;
    trimSilence: string;
    fade: string;
    reverse: string;
    normalise: string;
    monoOp: string;
    pitch: string;
    stretch: string;
    noEdits: string;
    pickSourceHint: string;
    keepEdits: string;
    openInDesigner: string;
    uploadAsIs: string;
    chopOnsets: string;
    chopEven: string;
    sens: string;
    chop: string;
    uploadSlices: string;
    kitStyle: string;
    uploadKit: string;
    generatingKit: string;
    chooseKitHint: string;
    editKitPad: string;
    packIntro: string;
    refresh: string;
    loading: string;
    noPacks: string;
    notInstalled: string;
    projectPrefix: string;
    startsEmpty: string;
    install: string;
    reinstall: string;
    remove: string;
    removeConfirm: string;
    sourcesSummary: string;
    samplesWord: string;
    patternsWord: string;
    songsWord: string;
    noSongs: string;
  };
  device: {
    connected: string;
    simulated: string;
    offline: string;
    midiCh: string;
    noPort: string;
    midiPort: string;
    simulatorOption: string;
    connect: string;
    reconnect: string;
    disconnect: string;
    refresh: string;
    activeProject: string;
    customAliases: string;
    patterns: string;
    songs: string;
    readEp133: string;
    reading: string;
    padSnapshot: string;
    padAliases: string;
    padUnread: string;
    padEmpty: string;
    padReadFailed: string;
    clickToAudition: string;
    openPadMap: string;
    pause: string;
    resume: string;
    clear: string;
    noteOff: string;
    hits: string;
    midiWaiting: string;
    readLibrary: string;
    searchPlaceholder: string;
    uploadedOnly: string;
    backupDevice: string;
    backingUp: string;
    cancel: string;
    soundsWord: string;
    emptySlotsWord: string;
    scanHint: string;
    noSamplesMatch: string;
    sampleInspector: string;
    play: string;
    wav: string;
    length: string;
    channels: string;
    rate: string;
    size: string;
    root: string;
    mode: string;
    editInDesigner: string;
    deleteUpload: string;
    backupSafetyTip: string;
    soundAliases: string;
    customCount: string;
    aliasPlaceholder: string;
    add: string;
    noCustomAliases: string;
    remove: string;
    allKitNames: string;
    archiveReview: {
      title: string;
      chooseFile: string;
      inspecting: string;
      emptyHint: string;
      readonlyNote: string;
      kindProject: string;
      kindSystem: string;
      samplesCount: string;
      projectsCount: string;
      conflictsCount: string;
      newSlotsCount: string;
      conflictBadge: string;
      clear: string;
    };
  };
  hoverTips: {
    playPattern: HoverTipContent;
    playSong: HoverTipContent;
    stop: HoverTipContent;
    loop: HoverTipContent;
    focus: HoverTipContent;
    browserSound: HoverTipContent;
    usbAudio: HoverTipContent;
    log: HoverTipContent;
    layout: HoverTipContent;
    connection: HoverTipContent;
    modeToggle: HoverTipContent;
    guide: HoverTipContent;
  };
  terms: {
    bpm: TermTipContent;
    swing: TermTipContent;
    grid: TermTipContent;
    bars: TermTipContent;
    sectionLayer: TermTipContent;
    midiExport: TermTipContent;
    projectSlots: TermTipContent;
    playMode: TermTipContent;
    adsr: TermTipContent;
    filter: TermTipContent;
    lfo: TermTipContent;
    rootNote: TermTipContent;
    lufs: TermTipContent;
    vary: TermTipContent;
    morph: TermTipContent;
    bounce: TermTipContent;
    onsets: TermTipContent;
    midiMonitor: TermTipContent;
    backup: TermTipContent;
    aliases: TermTipContent;
  };
  ep133: {
    sentHit: string;
    devicePad: string;
    localControls: string;
    hardwareSynced: string;
    hardwareClock: string;
    kbdPads: string;
    kbdPadsOn: string;
    kbdPadsAria: string;
    shiftBadge: string;
    keysBadge: string;
    recordBadge: string;
    faderPrefix: string;
    inspectorLabel: string;
    inspectorEmpty: string;
    studioActionLabel: string;
    comboLabel: string;
    controls: Record<Ep133ControlId, Ep133ControlDoc>;
  };
  guideDrawer: {
    title: string;
    subtitle: string;
    closeAria: string;
    tabs: {
      lessons: string;
      workflow: string;
      screen: string;
      combos: string;
    };
    progressLabel: string;
    loadDemo: string;
    loadDemoLoaded: string;
    jumpView: string;
    markDone: string;
    doneBadge: string;
    workflowIntro: string;
    screenIntro: string;
    howToTriggerLabel: string;
    screenCategories: {
      mode: string;
      group: string;
      transport: string;
      io: string;
    };
    searchPlaceholder: string;
    noMatches: string;
    categoryAll: string;
    categoryRecord: string;
    categoryEdit: string;
    categoryFx: string;
    categorySystem: string;
  };
  sampleBank: {
    title: string;
    subtitle: string;
    closeAria: string;
    samplesCount: string;
    loading: string;
    unavailable: string;
    kitsHeading: string;
    assignToPad: string;
    resetOverrides: string;
    revertPad: string;
    audition: string;
    assigned: string;
    searchPlaceholder: string;
    noMatches: string;
    categories: {
      all: string;
      kicks: string;
      snares: string;
      hats: string;
      toms: string;
      percussion: string;
      bass: string;
      keys: string;
      winds_strings: string;
      fx: string;
    };
  };
  sidebar: {
    workspace: string;
    audioDevice: string;
    tools: string;
    collapse: string;
    expand: string;
    openMenu: string;
  };
  soundsTabs: {
    studio: string;
    bank: string;
    packs: string;
  };
  remoteMcp: {
    title: string;
    subtitle: string;
    closeAria: string;
    statusConnected: string;
    statusConnecting: string;
    statusDisconnected: string;
    statusError: string;
    connectBtn: string;
    disconnectBtn: string;
    keepTabHint: string;
    relayUrlLabel: string;
    endpointLabel: string;
    copyBtn: string;
    copiedBtn: string;
    rotateBtn: string;
    rotateHint: string;
    clientSetupLabel: string;
    allowWritesLabel: string;
    allowWritesDesc: string;
    writesOn: string;
    writesOff: string;
    recentCallsLabel: string;
    clearCallsBtn: string;
    noCallsYet: string;
  };
  learn: {
    tocToggle: string;
    tocTitle: string;
    builtInTocTitle: string;
    sourceOfficial: string;
    sourceBuiltIn: string;
    searchPlaceholder: string;
    quickStartLabel: string;
    prevChapter: string;
    nextChapter: string;
    officialSource: string;
    loading: string;
    unavailableTitle: string;
    unavailableBody: string;
    openBuiltInGuide: string;
    noMatches: string;
    chapterCount: string;
    archetypes: {
      hub: string;
      "step-flow": string;
      "table-ref": string;
      "topic-cards": string;
      "simple-note": string;
    };
    stepMode: string;
    fullMode: string;
    prevStep: string;
    nextStep: string;
    markDone: string;
    doneBadge: string;
    completedCount: string;
    reverseLookup: string;
    reverseLookupHint: string;
    reverseLookupJumped: string;
    dismissNotice: string;
    tableFilterPlaceholder: string;
    noTableMatches: string;
    tableRowHighlightHint: string;
    midiTableHint: string;
    childChapters: string;
    noControlsHint: string;
    theoryLabel: string;
    demosLabel: string;
    stopDemo: string;
    verifyReady: string;
    verifyPassed: string;
    verifyPendingHits: string;
    usbConnected: string;
    usbSimulator: string;
    projectPrefix: string;
    groupPrefix: string;
    padsLoaded: string;
    switchToEmptyProject: string;
  };
}

export const enMessages: Messages = {
  notifications: enNotifications,
  meta: {
    id: "en",
    label: "English",
    shortLabel: "EN",
  },
  nav: {
    beat: "Beat",
    song: "Song",
    sounds: "Sounds",
    device: "Device",
    learn: "Learn",
    workspaceViews: "Workspace views",
  },
  topbar: {
    playPattern: "Pattern",
    playSong: "Song",
    stop: "Stop",
    stopAria: "Stop playback",
    loop: "Loop",
    loopAria: "Loop playback",
    focus: "Focus",
    focusAria: "Focus mode",
    browserSound: "Audio",
    browserSoundAria: "Toggle browser WebAudio synth",
    sampleBank: "Kits",
    sampleBankAria: "Open built-in CC0 & synth sample bank",
    remoteMcp: "MCP",
    remoteMcpAria: "Open Remote MCP bridge for external agents",
    log: "Log",
    logAria: "Toggle activity log",
    layout: "Layout",
    layoutAria: "Customize layout",
    beginnerMode: "Guide",
    proMode: "Pro",
    modeAria: "Toggle Beginner Guide or Pro mode",
    guideAria: "Open EP-133 lessons and official guide (?)",
    languageAria: "Switch language",
    languageGroup: "Language",
    transportAria: "Transport controls",
    layoutEdit: "Layout Edit",
    hidden: "Hidden:",
    layoutHint: "Reorder, resize columns (1–3), collapse, or hide cards.",
    resetView: "Reset view",
    done: "Done",
  },
  nowPlaying: {
    idle: "IDLE",
    queuedPrefix: "QUEUED",
    bar: "BAR",
    beat: "BEAT",
  },
  connection: {
    serverOffline: "Server offline",
    connectedFallback: "EP-133 Connected",
    noDevice: "No MIDI device",
    portsGroup: "MIDI Hardware Ports",
    noPorts: "No MIDI ports detected",
    autoConnect: "Auto-connect EP-133",
    simulator: "Browser simulator (no device)",
    disconnect: "Disconnect",
    refreshState: "Refresh State",
  },
  liveStrip: {
    listen: "Listen EP-133 Audio",
    stop: "Stop USB Audio",
    idle: "Idle · 25 Hz – 18 kHz",
    deviceFallback: "EP-133 USB Audio",
    errorFallback: "Could not open EP-133 audio input.",
  },
  log: {
    title: "Activity Log",
    description: "Recent MIDI, MCP, and playback events",
    openInEditor: "Open in editor",
    closeAria: "Close activity log",
    empty: "No activity recorded yet.",
  },
  modules: {
    "ep-unit": { title: "EP-133 K.O. II", subtitle: "Interactive hardware surface" },
    editor: { title: "Pattern Grid", subtitle: "Step lanes & live playhead" },
    patterns: { title: "Patterns", subtitle: "Library & device commits" },
    song: { title: "Song Timeline", subtitle: "Ordered sections & bars" },
    parts: { title: "Song Parts", subtitle: "Roles & pattern mix" },
    export: { title: "Export & Saved Songs", subtitle: "MIDI, MusicXML & snapshots" },
    pads: { title: "Pad Map", subtitle: "Groups A–D & slot assignments" },
    "sample-library": { title: "Sample Library", subtitle: "Browse, audition and assign device samples" },
    designer: { title: "Sound Designer", subtitle: "Synthesize, vary & upload" },
    packs: { title: "Sound Packs", subtitle: "Browse, install & chop" },
    identity: { title: "Device Identity", subtitle: "Port, clock & active project" },
    "device-pads": { title: "Pad Bank Snapshot", subtitle: "Assigned samples per pad" },
    midi: { title: "MIDI Monitor", subtitle: "Live pad & clock feed" },
    backup: { title: "Backup & Aliases", subtitle: "Device snapshot & sound aliases" },
    "learn-unit": { title: "EP-133 K.O. II", subtitle: "Linked hardware surface & key highlights" },
    tutorial: { title: "Official Interactive Guide", subtitle: "Step-by-step OS 2.5 manual & demos" },
  },
  guides: {
    beginnerBadge: "GUIDE MODE",
    openGuideBtn: "Lessons & Manual",
    stepsToggle: "Quick steps",
    switchToPro: "Switch to Pro mode",
    views: {
      beat: {
        title: "Beat Quick Start",
        steps: [
          { step: "01", text: "Click Group A–D pads on EP-133 (or Track names) to audition sounds." },
          { step: "02", text: "Click or drag across Pattern Grid steps to paint a rhythm loop." },
          { step: "03", text: "Press Play Pattern (or Space) and save good ideas to the Patterns library." },
        ],
      },
      song: {
        title: "Song Quick Start",
        steps: [
          { step: "01", text: "Drag Patterns from Song Parts or press + to append sections." },
          {
            step: "02",
            text: "Light multiple cells in one column to stack patterns together (top lane sets BPM).",
          },
          { step: "03", text: "Adjust ×N repeats, press Play Song, or export standard MIDI / MusicXML." },
        ],
      },
      sounds: {
        title: "Sounds Quick Start",
        steps: [
          { step: "01", text: "Inspect or remap EP-133 Project 1–9 pads in Pad Map." },
          {
            step: "02",
            text: "Shape synth tones, record/chop USB audio, or build a 12-pad Kit in Sound Designer.",
          },
          { step: "03", text: "Install complete Sound Packs into empty Projects 6–9 in one click." },
        ],
      },
      device: {
        title: "Device Quick Start",
        steps: [
          { step: "01", text: "Check USB MIDI connection & channel, or switch to the browser simulator." },
          { step: "02", text: "Watch MIDI Monitor to verify notes sent to or played on EP-133." },
          {
            step: "03",
            text: "Back up your EP-133 samples before uploading custom sounds or editing slots.",
          },
        ],
      },
      learn: {
        title: "Interactive Tutorial",
        steps: [
          {
            step: "01",
            text: "Follow each step on the right to see matching keys light up on the left unit.",
          },
          { step: "02", text: "Audition audio demos and inspect LCD preview readouts right in the browser." },
          {
            step: "03",
            text: "Enable Inspect Key to click any physical control and jump straight to its chapter.",
          },
        ],
      },
    },
  },
  beat: {
    patternNamePlaceholder: "pattern name…",
    patternNameAria: "Pattern name",
    save: "Save",
    new: "New",
    undoAria: "Undo edit",
    redoAria: "Redo edit",
    play: "Play",
    stop: "Stop",
    midi: "MIDI",
    xml: "XML",
    tabGrid: "Grid",
    tabScore: "Score",
    tabText: "Text",
    bpm: "BPM",
    swing: "Swing",
    swingOff: "off",
    grid: "Grid",
    bars: "Bars",
    decreaseBarsAria: "Decrease bars",
    increaseBarsAria: "Increase bars",
    brush: "Brush",
    velocityMenuLabel: "1–9",
    exportMenuLabel: "Export",
    brushes: {
      cycle: { label: "cycle", title: "Click cycles rest → hit → accent → ghost" },
      x: { label: "x", title: "Hit (velocity 100)" },
      X: { label: "X", title: "Accent (127)" },
      o: { label: "o", title: "Ghost (50)" },
      "-": { label: "–", title: "Hold the previous note" },
      ".": { label: "·", title: "Rest (erase)" },
    },
    keyButton: "Key",
    keyShortcuts:
      "Drag to paint · Shift-drag holds (–) · Right-click or Alt-click erases · Click track name to hear it, double-click to rename.",
    keyDetails: {
      hit: "velocity 100",
      accent: "velocity 127",
      ghost: "velocity 50",
      level: "velocity",
      hold: "sustain previous hit",
      rest: "silence",
    },
    noTracks: "No tracks yet. Add one below.",
    trackHeader: "Track",
    notesLabel: "notes",
    notesPlaceholder: "C1 Eb1 G0 (C4 = middle C, chords with +)",
    addTrack: "Add track",
    addButton: "Add",
    groupKitNames: "Kit names",
    groupPads: "Pads",
    groupChannels: "MIDI channel (pitched)",
    filterPlaceholder: "Filter patterns…",
    filterAria: "Filter patterns",
    patternsCount: "patterns",
    emptyPatterns: "No patterns yet. Name one in the editor and press Save.",
    noMatchPatterns: "No patterns match",
    barUnit: "bar",
    barsUnit: "bars",
    badParse: "doesn't parse",
    confirmDelete: "delete?",
    scoreWaiting: "Waiting for valid pattern score…",
    scoreLegendNote: "> accent · ( ) ghost · ○ open · swing is played, not written",
  },
  song: {
    openSongPrefix: "open a song",
    noSavedSongs: "no saved songs yet",
    songNamePlaceholder: "song name…",
    save: "Save",
    delete: "Delete",
    confirmDelete: "Delete?",
    new: "New",
    arrangeHint: "Arrange · light cells in a column to layer patterns, add columns to play them in turn",
    cornerLabel: "lanes ↓ · sections →",
    emptySectionDetail: "empty: light a cell below",
    cantPlaySection: "can't play",
    dropPatternHere: "drop a pattern here",
    emptyState:
      "Drag a pattern onto the grid, or press + on it in the list, to start a song. Light more cells in a column to layer patterns.",
    playSong: "Play song",
    stop: "Stop",
    loop: "Loop",
    asText: "As text",
    asTextPlaceholder: "intro x2, verse x4, verse+bass x4, chorus x8",
    activeTimeline: "ACTIVE TIMELINE",
    sectionWord: "section",
    sectionsWord: "sections",
    downloadMidi: "Download MIDI",
    downloadMusicXml: "Download MusicXML",
    exportEmptyHint: "Build an arrangement or open a saved song to enable MIDI / MusicXML export.",
    savedSongs: "SAVED SONGS",
    noSavedSongsList: "No saved songs in library yet.",
  },
  sounds: {
    project: "Project",
    readAll: "Read all",
    reading: "Reading…",
    groupPrefix: "Group",
    bankMap: "4×3 BANK MAP",
    empty: "empty",
    emptyPad: "empty pad",
    hit: "▶ Hit",
    read: "Read",
    soundSlot: "Sound slot",
    midiChannel: "MIDI channel",
    channelNone: "none",
    playMode: "Play mode",
    level: "Level",
    pan: "Pan",
    atk: "Atk",
    rel: "Rel",
    selectPadHint: "Select a pad to inspect or edit",
    undo: "Undo",
    apply: "Apply",
    writing: "Writing…",
    startFrom: "Start from…",
    startNewGroup: "new",
    emptyDesign: "empty design",
    presetsPrefix: "presets",
    savedGroup: "saved",
    designNamePlaceholder: "sound name",
    designNameAria: "Design name",
    save: "Save",
    delete: "Delete",
    tabDesign: "Design",
    tabSample: "Sample",
    tabKit: "Kit",
    tabHints: {
      design: "Shape synth layers, envelopes, and effects with live scopes before uploading.",
      sample: "Record EP-133 audio, load WAV/MP3 files, trim & chop slices non-destructively.",
      kit: "Generate 12 matched drum sounds for Group A pads in one style and batch upload.",
    },
    loadingDesigner: "Loading synthesis engine & presets…",
    play: "▶ Play",
    hold: "Hold",
    stop: "■ Stop",
    outputComputer: "Output: This computer",
    varyBtn: "Vary ×6",
    varying: "Varying…",
    amt: "Amt",
    keep: "keep:",
    locks: {
      "layers.*.params": "engines",
      "layers.*.amp": "envelopes",
      "layers.*.pitch": "pitch",
      "layers.*.filter": "filters",
      effects: "effects",
    },
    useVariation: "use",
    morphTo: "Morph to",
    morphBtn: "Morph",
    targetSlot: "Target slot",
    targetSlotAuto: "auto",
    uploadDevice: "⤒ Upload to device",
    uploading: "Uploading…",
    nextFreeSlot: "next free slot",
    facts: {
      length: "length",
      pitch: "pitch",
      loudness: "loudness",
      peak: "peak",
      bright: "bright",
      attack: "attack",
      decay: "decay",
      mode: "mode",
      size: "size",
      upload: "upload",
      ch: "ch",
      root: "root",
    },
    unpitched: "unpitched",
    stereo: "stereo",
    mono: "mono",
    layersHeader: "Layers",
    addLayer: "+ layer",
    solo: "solo",
    engine: "Engine",
    source: "Source",
    effectsHeader: "Effects · in order",
    addEffect: "+ effect",
    sampleDeviceHeader: "Sample · Device",
    sampleCard: "sample",
    onDeviceCard: "on the device",
    rootNote: "root note",
    rootAuto: "auto (detect)",
    rootNone: "none (C4)",
    stereoNote: "pans & width",
    controlGroups: {},
    controlLabels: {},
    engineLabels: {},
    effectLabels: {},
    recordEp133: "● Record EP-133",
    recordMic: "Mic",
    recordTab: "Tab audio",
    stopRec: "■ Stop rec",
    loadFile: "Load file",
    currentPattern: "current pattern",
    bounce: "Bounce",
    bouncing: "Bouncing…",
    sourcesHeader: "Sources",
    noSources: "Nothing yet: record the EP-133, bounce a pattern, or load a file.",
    noSourceSelected: "No source selected",
    trimSel: "Trim sel",
    trimSilence: "Trim silence",
    fade: "Fade",
    reverse: "Reverse",
    normalise: "Normalise",
    monoOp: "Mono",
    pitch: "Pitch",
    stretch: "Stretch",
    noEdits: "No edits: original audio.",
    pickSourceHint: "Pick or record a source.",
    keepEdits: "Keep edits",
    openInDesigner: "Open in Designer",
    uploadAsIs: "Upload as is",
    chopOnsets: "onsets",
    chopEven: "even",
    sens: "Sens",
    chop: "Chop",
    uploadSlices: "Upload slices",
    kitStyle: "Kit style",
    uploadKit: "⤒ Upload kit (12 slots)",
    generatingKit: "Generating kit…",
    chooseKitHint: "Choose a kit style to generate 12 coordinated sounds.",
    editKitPad: "edit →",
    packIntro: "Install sample packs, pad maps, patterns & songs in one click.",
    refresh: "Refresh",
    loading: "Loading…",
    noPacks: "No packs found. Packs live in ~/.koii-studio/packs.",
    notInstalled: "Not installed",
    projectPrefix: "project",
    startsEmpty: "starts empty",
    install: "⤒ Install",
    reinstall: "Reinstall",
    remove: "Remove",
    removeConfirm: "Remove?",
    sourcesSummary: "Sources",
    samplesWord: "samples",
    patternsWord: "patterns",
    songsWord: "songs",
    noSongs: "no songs",
  },
  device: {
    connected: "CONNECTED",
    simulated: "SIMULATED",
    offline: "OFFLINE",
    midiCh: "MIDI CH",
    noPort: "No MIDI port selected",
    midiPort: "MIDI Port",
    simulatorOption: "simulator (virtual EP-133)",
    connect: "Connect",
    reconnect: "Reconnect",
    disconnect: "Disconnect",
    refresh: "Refresh",
    activeProject: "Active project",
    customAliases: "Custom aliases",
    patterns: "Patterns",
    songs: "Songs",
    readEp133: "Read EP-133",
    reading: "Reading…",
    padSnapshot: "Device pads · last read",
    padAliases: "Workbench pad aliases",
    padUnread: "Unread",
    padEmpty: "Empty",
    padReadFailed: "Pad read failed",
    clickToAudition: "Click pad to audition",
    openPadMap: "Open Pad Map →",
    pause: "Pause",
    resume: "Resume",
    clear: "Clear",
    noteOff: "note-off",
    hits: "hits",
    midiWaiting: "Waiting for MIDI activity (hit a pad on EP-133 or play a pattern)…",
    readLibrary: "Read library",
    searchPlaceholder: "Search slot or name…",
    uploadedOnly: "uploaded",
    backupDevice: "Backup device",
    backingUp: "Backing up…",
    cancel: "Cancel",
    soundsWord: "sounds",
    emptySlotsWord: "empty slots",
    scanHint: "Click “Read library” to scan all EP-133 sample slots.",
    noSamplesMatch: "No samples match.",
    sampleInspector: "Sample inspector",
    play: "▶ Play",
    wav: "⬇ WAV",
    length: "length",
    channels: "channels",
    rate: "rate",
    size: "size",
    root: "root",
    mode: "mode",
    editInDesigner: "Edit in Designer",
    deleteUpload: "Delete upload",
    backupSafetyTip: "Tip: Always run Backup once before uploading or overwriting EP-133 slots.",
    soundAliases: "Sound Aliases",
    customCount: "custom",
    aliasPlaceholder: "alias (e.g. sub)",
    add: "Add",
    noCustomAliases: "No custom aliases yet. Map friendly names to pads (A.) or channels (ch1).",
    remove: "Remove",
    allKitNames: "All Kit Names",
    archiveReview: {
      title: "Official Archive Review (.pak / .ppak)",
      chooseFile: "Inspect .pak / .ppak",
      inspecting: "Inspecting archive…",
      emptyHint:
        "Select an official Teenage Engineering .pak or .ppak backup to inspect its samples before touching your EP-133.",
      readonlyNote: "Read-only inspection in your browser — nothing is uploaded or overwritten.",
      kindProject: "Project backup",
      kindSystem: "User backup",
      samplesCount: "samples",
      projectsCount: "projects",
      conflictsCount: "slot conflicts",
      newSlotsCount: "empty slots",
      conflictBadge: "occupied",
      clear: "Clear",
    },
  },
  hoverTips: {
    playPattern: {
      title: "Play Pattern",
      body: "Plays the pattern open in Pattern Grid over USB MIDI to your EP-133 (or browser synth).",
      shortcut: "Space",
      hardwareRef: "EP-133: PLAY button · single pattern loop",
    },
    playSong: {
      title: "Play Song",
      body: "Plays the full arranged timeline built in Song View, switching sections in order.",
      hardwareRef: "EP-133: SONG MODE · chained scenes",
    },
    stop: {
      title: "Stop All Playback",
      body: "Stops all active patterns, songs, and ringing MIDI notes immediately (MIDI Panic).",
      shortcut: "Esc",
      hardwareRef: "EP-133: PLAY stops playback · double-tap cuts tails",
    },
    loop: {
      title: "Loop Toggle",
      body: "When active (orange), repeats the pattern or song continuously so you can tweak grooves hands-free.",
      hardwareRef: "EP-133: SHIFT + PLAY · continuous loop",
    },
    focus: {
      title: "Focus Mode",
      body: "Dims everything outside the active editor or arranger so you can concentrate on rhythm & sound.",
    },
    browserSound: {
      title: "Browser Sound (WebAudio)",
      body: "Built-in lightweight drum/synth preview when EP-133 is offline or you have no headphones on the unit.",
    },
    usbAudio: {
      title: "EP-133 USB Audio Monitor",
      body: "Streams live stereo audio from EP-133 over USB-C (OS 2.5+) directly into the spectrum & peak meter.",
      hardwareRef: "EP-133 OS 2.5: Audio over USB-C (never uses laptop mic)",
    },
    log: {
      title: "Activity Log",
      body: "Shows live MIDI commands, MCP AI actions, and any device warnings with one-click jump to editor.",
    },
    layout: {
      title: "Customize Layout",
      body: "Reorder, resize (1–3 columns), collapse, or hide cards per view to match your screen.",
    },
    connection: {
      title: "Hardware Connection",
      body: "Pick your USB MIDI EP-133 port, auto-connect, or launch the offline virtual EP-133 simulator.",
      hardwareRef: "EP-133: USB-C carries both MIDI & Audio",
    },
    modeToggle: {
      title: "Guide Mode / Pro Mode",
      body: "Switch between Beginner Guide (step banners, hover explanations, ? glossary tips) and clean Pro workspace.",
    },
    guide: {
      title: "EP-133 Lessons & Reference",
      body: "Step-by-step playable lessons, 5-layer Project→Song architecture, interactive 66-icon screen atlas, and searchable combos.",
      shortcut: "?",
      hardwareRef: "Based on official TE EP-133 guides (Workflow, Get Started, FX, System)",
    },
  },
  terms: {
    bpm: {
      title: "BPM (Beats Per Minute)",
      body: "Controls tempo speed (40–240). Hip-hop/Lo-Fi is often 75–95 BPM; House/Techno is 120–130 BPM.",
      hardwareRef: "EP-133: TEMPO button + X/Y knob",
    },
    swing: {
      title: "Swing",
      body: "Shifts even steps slightly late (50% = straight timing; 55–65% = bouncy human pocket feel).",
      hardwareRef: "EP-133: SHIFT + TIMING · swing amount",
    },
    grid: {
      title: "Grid Resolution",
      body: "How many steps fit in one beat: 1/16 gives 4 steps per beat (standard), 1/32 doubles detail, 1/8T gives triplets.",
      hardwareRef: "EP-133: TIMING quantize subdivision",
    },
    bars: {
      title: "Bars",
      body: "Length of one loop cycle in 4/4 time (1 bar = 4 beats = 16 steps on a 1/16 grid).",
      hardwareRef: "EP-133: PATTERN length",
    },
    sectionLayer: {
      title: "Sections & Pattern Layering",
      body: "Each column is one Song Section; lighting multiple rows in the same column plays those patterns simultaneously.",
      hardwareRef: "EP-133: Scene & Group A–D layering",
    },
    midiExport: {
      title: "MIDI vs MusicXML Export",
      body: "Download .mid to drag beats into Ableton/Logic/FL Studio; download .musicxml to open printable notation.",
    },
    projectSlots: {
      title: "EP-133 Projects 1–9",
      body: "EP-133 stores 9 independent Projects. Projects 1–5 ship with factory demos; Projects 6–9 start empty for your packs.",
      hardwareRef: "EP-133: MAIN + 1–9 selects active project",
    },
    playMode: {
      title: "Pad Play Mode",
      body: "oneshot plays full sample on tap; key plays only while held (great for bass/chords); legato glides pitched notes.",
      hardwareRef: "EP-133: SOUND EDIT → ONE / KEY / LEG",
    },
    adsr: {
      title: "Amp Envelope (ADSR)",
      body: "Shapes volume over time: Attack (fade-in), Hold, Decay (drop), Sustain, and Release (tail fade after release).",
      hardwareRef: "EP-133: AMP envelope ATK / REL",
    },
    filter: {
      title: "Filter",
      body: "Removes frequencies: Lowpass keeps warm bass & cuts highs (classic lo-fi); Highpass removes rumble; Resonance boosts the cutoff edge.",
    },
    lfo: {
      title: "LFO (Low-Frequency Oscillator)",
      body: "Slowly wobbles pitch, filter cutoff, level, or pan automatically for vibrato, tremolo, or sweeping motion.",
    },
    rootNote: {
      title: "Root Note",
      body: "The reference note EP-133 uses when spreading a sample across keyboard keys. 'auto' detects pitched samples automatically.",
    },
    lufs: {
      title: "LUFS & Peak dB",
      body: "LUFS measures perceived loudness (drums/basses typically sit around -14 to -8 LUFS); Peak dB stays below 0.0 dB to prevent clipping.",
    },
    vary: {
      title: "Vary ×6",
      body: "Generates 6 instant variations of your sound while locking any sections you want to keep unchanged.",
    },
    morph: {
      title: "Morph",
      body: "Blends parameters smoothly between your current design and another preset or saved sound (0% = current, 100% = target).",
    },
    bounce: {
      title: "Bounce Pattern to Sample",
      body: "Plays a pattern on EP-133 while recording its USB audio output back as a clean, tempo-synced WAV loop.",
    },
    onsets: {
      title: "Chop Mode (Onsets vs Even)",
      body: "'onsets' detects drum hits automatically so each kick/snare becomes its own slice; 'even' cuts into N equal pieces.",
      hardwareRef: "EP-133 OS 2.5: AUTO CHOP / EQUAL CHOP",
    },
    midiMonitor: {
      title: "MIDI Monitor",
      body: "Displays real-time MIDI notes sent out to EP-133 (OUT) and pads hit directly on the hardware (IN).",
    },
    backup: {
      title: "Device Sample Backup",
      body: "Downloads EP-133's internal sound memory locally (skipping unchanged slots) so you can safely experiment & restore.",
    },
    aliases: {
      title: "Sound Aliases",
      body: "Readable nicknames (e.g. kick → A., bass → ch1) used when writing pattern tracks instead of raw pad codes.",
    },
  },
  ep133: {
    sentHit: "sent hit",
    devicePad: "device pad",
    localControls: "BPM, FX & fader · workbench",
    hardwareSynced: "Synced: project/group/pad · MIDI clk 102 for live BPM",
    hardwareClock: "EP-133 clock",
    kbdPads: "Keys",
    kbdPadsOn: "Keys ON",
    kbdPadsAria: "Toggle QWERTY keyboard pad triggers",
    shiftBadge: "SHIFT",
    keysBadge: "KEYS",
    recordBadge: "REC ARM",
    faderPrefix: "FADER",
    inspectorLabel: "EP-133 Key Guide",
    inspectorEmpty: "Hover or click any key on EP-133 to see what it does on hardware and in KOII Studio.",
    studioActionLabel: "In Studio",
    comboLabel: "Hardware",
    controls: {
      volume: {
        title: "VOLUME Knob",
        body: "Sets overall unit output gain.",
        combo: "Top-left knob · hardware speaker/line output",
        studio: "Drag vertically (visual trim for unit output).",
      },
      sound: {
        title: "SOUND / EDIT",
        body: "Selects pads & samples (1–999), or adjusts 6 pages of Sound Edit (trim, envelope, pitch, MIDI).",
        combo: "SOUND = pick sound · SHIFT + SOUND = Sound Edit · Hold 2s = save",
        studio: "Click to open Sounds View (Shift: Sound Designer).",
      },
      main: {
        title: "MAIN / COMMIT",
        body: "Returns to Main performance view, or Commits the current Scene & duplicates it into a new variation.",
        combo: "MAIN = beat view · MAIN + 1–9 = project · SHIFT + MAIN = Commit",
        studio: "Click to focus Beat View · SHIFT + MAIN saves current pattern.",
      },
      tempo: {
        title: "TEMPO / LOOP",
        body: "Controls project BPM and time signature; combined with SHIFT, toggles continuous pattern looping.",
        combo: "TEMPO + X/Y = BPM/Swing · SHIFT + TEMPO = Loop",
        studio: "Click to toggle Loop playback.",
      },
      knobX: {
        title: "X Knob (BPM / Value)",
        body: "Context knob for tempo BPM, sample start, attack, filter cutoff, or effect rate.",
        combo: "Drag up/down in Beat View to dial BPM (40–240)",
        studio: "Drag vertically to change Pattern BPM.",
      },
      knobY: {
        title: "Y Knob (Swing / Fine)",
        body: "Context knob for Swing %, sample length, release, resonance, or effect mix.",
        combo: "Drag up/down in Beat View to dial Swing (50%–75%)",
        studio: "Drag vertically to change Pattern Swing.",
      },
      keys: {
        title: "KEYS Mode",
        body: "Turns all 12 pads into a chromatic musical keyboard (C through B) to play melodies or basslines.",
        combo: "KEYS + −/+ switches octaves · KEYS + TIMING = Arpeggiator",
        studio: "Toggle chromatic note labels across all 12 pads.",
      },
      fader: {
        title: "FADER Target",
        body: "Assigns the vertical slider to control Group Level, Pitch, LPF, HPF, or FX Send.",
        combo: "Hold FADER + any Pad (silkscreen row) · supports automation",
        studio: "Click to cycle active Fader target (LEVEL / PITCH / LPF / HPF / FX).",
      },
      faderSlider: {
        title: "Fader Slider",
        body: "Smooth vertical slider controlling the bound mix or filter target for the active Group.",
        combo: "Drag vertically or press Up/Down arrows",
        studio: "Tracks selected Fader parameter percentage.",
      },
      shift: {
        title: "SHIFT Modifier",
        body: "Unlocks secondary bottom labels (EDIT, COMMIT, CHOP, CORRECT, OUTPUT, SYSTEM) on every key.",
        combo: "SHIFT + MAIN (Commit) · SHIFT + ERASE (System) · SHIFT + −/+ (Step 1.1.1)",
        studio: "Click to latch SHIFT and highlight secondary functions.",
      },
      group: {
        title: "Group A / B / C / D",
        body: "Each Project has 4 Banks × 12 Pads: traditionally A = Drums, B = Bass, C = Melody, D = Loops.",
        combo: "Press A–D to switch bank (notes C2–B5) · Hold + Fader = Mix",
        studio: "Switch visible 12-pad bank (links with Step Grid track hover).",
      },
      pad: {
        title: "4×3 Pressure Pads",
        body: "Velocity-sensitive pads arranged calculator-style (. / 0 / ENTER on bottom row, 7 / 8 / 9 on top).",
        combo: "Orange = triggered from Studio · Blue = pressed on physical EP-133",
        studio: "Click (or turn on Keys for 123/QWE/ASD/ZXC) to audition; arms step-record when REC is lit.",
      },
      sample: {
        title: "SAMPLE / CHOP",
        body: "Records from Built-in Mic, Line-In, or USB Audio, and slices breaks via Auto/Manual Chop.",
        combo: "Group + SAMPLE + Pad (hold to record) · SHIFT + SAMPLE = Chop",
        studio: "Click to open Sample Recorder & Auto/Even Chopper.",
      },
      timing: {
        title: "TIMING / CORRECT",
        body: "Sets step grid subdivision (1/8, 1/8T, 1/16, 1/16T, 1/32), quantize correct, and Note Repeat.",
        combo: "TIMING + X = note interval · SHIFT + TIMING = Swing",
        studio: "Click to cycle Pattern Grid subdivision (1/8 → 1/16 → 1/16T → 1/32).",
      },
      fx: {
        title: "FX / OUTPUT",
        body: "Assigns 6 master send FX (Delay, Reverb, Distortion, Chorus, Filter, Compressor) and triggers Punch-in FX 2.0.",
        combo: "Hold FX + Pad = Punch-in FX · SHIFT + FX = Output/Audio",
        studio: "Click to toggle FX indicator · SHIFT + FX toggles Browser Audio.",
      },
      erase: {
        title: "ERASE / SYSTEM",
        body: "Erases pad hits, clears patterns, or enters System Settings (100–511 codes) with SHIFT.",
        combo: "ERASE + Pad = erase track · SHIFT + ERASE = System Settings",
        studio: "Click to pick Rest/Erase brush · SHIFT + ERASE opens Device View.",
      },
      minus: {
        title: "− Minus (Tempo / Prev)",
        body: "Decreases Tempo, steps backward in Step Sequencer, or scrolls down sound numbers.",
        combo: "SHIFT + − returns to step 1.1.1",
        studio: "Click to decrease Pattern BPM by 1.",
      },
      plus: {
        title: "+ Plus (Tempo / Next)",
        body: "Increases Tempo, steps forward in Step Sequencer, or scrolls up sound numbers.",
        combo: "RECORD + + doubles pattern bar length",
        studio: "Click to increase Pattern BPM by 1.",
      },
      record: {
        title: "RECORD",
        body: "Tapping RECORD then PLAY starts live recording after a 4-beat count-in; holding RECORD + Pad step-writes.",
        combo: "RECORD + PLAY = Live Rec · RECORD + Pad = Step Rec · RECORD + + = Extend",
        studio: "Click to arm step-write: hitting any Pad writes a hit at the active step.",
      },
      play: {
        title: "PLAY / STOP",
        body: "Starts and stops current pattern playback immediately.",
        combo: "Spacebar shortcut · Double-tap cuts all ringing notes",
        studio: "Toggle playback of the active pattern.",
      },
    },
  },
  guideDrawer: {
    title: "EP-133 Interactive Lessons & Official Manual",
    subtitle: "Grounded in Teenage Engineering official EP-133 K.O. II guides",
    closeAria: "Close lessons & manual drawer",
    tabs: {
      lessons: "Lessons",
      workflow: "Workflow",
      screen: "Screen Atlas",
      combos: "Manual",
    },
    progressLabel: "Beginner progress",
    loadDemo: "Load lesson demo & try it",
    loadDemoLoaded: "Lesson demo loaded! Press Space or Play to listen.",
    jumpView: "Open view",
    markDone: "Mark done",
    doneBadge: "Completed",
    workflowIntro:
      "Everything inside EP-133 follows a clear 5-level hierarchy. Click any node below to see how it maps to KOII Studio:",
    screenIntro:
      "Hover or click any chip below to light up that exact Super Segment zone on the EP-133 display and read its meaning.",
    howToTriggerLabel: "How to trigger",
    screenCategories: {
      mode: "Modes & Readouts",
      group: "Groups A–D & Voice Meters",
      transport: "Transport, Keys & Fader",
      io: "FX, Knobs & Connections",
    },
    searchPlaceholder: "Search combos, Reverb, Velocity, System codes (e.g. 301)…",
    noMatches: "No official guide entries match your search.",
    categoryAll: "All",
    categoryRecord: "Workflow & Rec",
    categoryEdit: "Edit & Chop",
    categoryFx: "6 Master FX",
    categorySystem: "System Codes",
  },
  sampleBank: {
    title: "Built-in Sample Bank",
    subtitle: "CC0-1.0 public domain & MIT synth kits for browser playback",
    closeAria: "Close sample bank drawer",
    samplesCount: "samples",
    loading: "Loading sample catalog…",
    unavailable: "Could not load sample catalog.",
    kitsHeading: "5 Complete 48-Pad Kit Presets",
    assignToPad: "Target pad",
    resetOverrides: "Reset",
    revertPad: "Revert",
    audition: "Play",
    assigned: "Assigned",
    searchPlaceholder: "Search kicks, snares, piano, bass, sax, 808…",
    noMatches: "No samples match your search.",
    categories: {
      all: "All",
      kicks: "Kicks",
      snares: "Snares",
      hats: "Hats & Cym",
      toms: "Toms",
      percussion: "Percussion",
      bass: "Bass",
      keys: "Keys",
      winds_strings: "Winds & Strings",
      fx: "FX",
    },
  },
  sidebar: {
    workspace: "Workspace",
    audioDevice: "Device & Audio",
    tools: "Studio Tools",
    collapse: "Collapse sidebar",
    expand: "Expand sidebar",
    openMenu: "Open navigation",
  },
  soundsTabs: {
    studio: "Pad Map & Designer",
    bank: "Built-in 222 Library",
    packs: "Device Samples & Packs",
  },
  remoteMcp: {
    title: "Remote MCP Bridge",
    subtitle: "Let Codex, Claude Code, or Cursor control this Studio tab and USB EP-133",
    closeAria: "Close Remote MCP drawer",
    statusConnected: "Connected",
    statusConnecting: "Connecting",
    statusDisconnected: "Offline",
    statusError: "Error",
    connectBtn: "Connect Relay",
    disconnectBtn: "Disconnect",
    keepTabHint:
      "Keep this browser tab open while an external Agent runs tools. Audio timing stays 100% local in the browser.",
    relayUrlLabel: "Cloudflare Relay Server URL",
    endpointLabel: "Remote MCP Endpoint (HTTP)",
    copyBtn: "Copy",
    copiedBtn: "Copied",
    rotateBtn: "Rotate Token",
    rotateHint: "Generate a fresh session token and invalidate the old URL",
    clientSetupLabel: "Agent Quick Setup",
    allowWritesLabel: "Allow Hardware Writes",
    allowWritesDesc:
      "Permit external agents to assign pads or upload samples to connected USB EP-133 hardware.",
    writesOn: "Allowed",
    writesOff: "Blocked",
    recentCallsLabel: "Recent Tool Calls",
    clearCallsBtn: "Clear",
    noCallsYet: "No Remote MCP calls recorded in this session yet.",
  },
  learn: {
    tocToggle: "Contents",
    tocTitle: "Official OS 2.5 Guide",
    builtInTocTitle: "EP-133 Interactive Course",
    sourceOfficial: "Official Local",
    sourceBuiltIn: "Built-in",
    searchPlaceholder: "Filter chapters or topics…",
    quickStartLabel: "Quick Start",
    prevChapter: "Previous",
    nextChapter: "Next",
    officialSource: "Official Page",
    loading: "Loading tutorial chapter…",
    unavailableTitle: "Local Official Guide Mirror Not Loaded",
    unavailableBody:
      "The local EP-133 OS 2.5 documentation directory (docs/.local/ep133-reference/) is only served in Vite dev or preview mode. You can open the built-in manual instead.",
    openBuiltInGuide: "Open Built-in Manual",
    noMatches: "No chapters match your search.",
    chapterCount: "chapters",
    archetypes: {
      hub: "Chapter Hub",
      "step-flow": "Step-by-step",
      "table-ref": "Reference Table",
      "topic-cards": "Topic Guide",
      "simple-note": "Focused Note",
    },
    stepMode: "Steps",
    fullMode: "Full Page",
    prevStep: "Prev Step",
    nextStep: "Next Step",
    markDone: "Mark Done",
    doneBadge: "Done",
    completedCount: "Completed",
    reverseLookup: "Inspect Key → Chapter",
    reverseLookupHint: "Click any key on the EP-133 left panel to jump to its official chapter.",
    reverseLookupJumped: "Jumped to chapter",
    dismissNotice: "Dismiss",
    tableFilterPlaceholder: "Filter table rows…",
    noTableMatches: "No rows match this filter.",
    tableRowHighlightHint: "Click any row below to highlight its keys on the left EP-133.",
    midiTableHint: "Click any row below to highlight and audition that pad on the left unit.",
    childChapters: "Subsections",
    noControlsHint: "No specific hardware key combo detected for this section.",
    theoryLabel: "Beginner Concept Note",
    demosLabel: "Audio Comparison Demo",
    stopDemo: "Stop Demo",
    verifyReady: "Waiting for hardware or virtual action",
    verifyPassed: "Verified",
    verifyPendingHits: "Recorded hits",
    usbConnected: "USB Hardware",
    usbSimulator: "Simulator",
    projectPrefix: "P.",
    groupPrefix: "Group",
    padsLoaded: "pads loaded",
    switchToEmptyProject: "Switch to empty P.06",
  },
};
