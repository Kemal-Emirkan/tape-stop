/** Languages the game ships texts for. */
export type Language = 'de' | 'en';

/** URL parameter that forces a language, e.g. ?lang=en. */
const LANGUAGE_QUERY_PARAM = 'lang';

/** Language used when neither the URL nor the browser asks for a supported one. */
const DEFAULT_LANGUAGE: Language = 'de';

/** Separator between language and region in a browser language tag ('en-US'). */
const LANGUAGE_TAG_SEPARATOR = '-';

/**
 * German texts; the reference set that every other language must match key by key.
 * Placeholders in curly braces are replaced by the UI.
 */
const STRINGS_DE = {
  mainMenuTitle: 'Tape Stop',
  mainMenuStart: 'Start',
  pauseTitle: 'Pause',
  pauseResume: 'Weiter',
  pauseRestart: 'Neustart',
  pauseMainMenu: 'Hauptmenü',
  gameOverTitle: 'Game Over',
  gameOverProgress: '{percent} % des Songs geschafft',
  winTitle: 'Geschafft!',
  winResult: '{percent} % des Songs geschafft · {lives} von {maxLives} Leben übrig',
  controlsEntry: '{key} {action}',
  controlsSeparator: ' · ',
  controlsActionJump: 'springen',
  controlsActionSlide: 'rutschen',
  controlsActionAttack: 'angreifen',
  controlsActionPause: 'Pause',
  controlsActionRestart: 'Neustart',
  controlsKeyEscape: 'Esc',
  mediaPickerLabel: 'Song oder Video wählen',
  mediaPickerHint: 'Erlaubte Formate: {formats}',
  mediaLoading: 'Datei wird geladen …',
  mediaLoadingDemo: 'Demo-Song wird geladen …',
  mediaAnalyzing: 'Song wird analysiert …',
  mediaLoaded: 'Geladen: {fileName} ({duration})',
  mediaErrorUnsupportedType: 'Dieser Dateityp wird nicht unterstützt. Erlaubt sind: {formats}.',
  mediaErrorEmpty: 'Die Datei ist leer.',
  mediaErrorTooLarge: 'Die Datei ist zu groß. Erlaubt sind höchstens {maxSizeMb} MB.',
  mediaErrorDecodeAudio:
    'Der Ton dieser Datei konnte nicht gelesen werden. Bitte wähle eine andere Datei oder ein anderes Format, zum Beispiel MP3 oder WAV.',
  mediaErrorDecodeVideo:
    'Die Tonspur dieser Videodatei ist nicht lesbar. Bitte wähle eine andere Datei oder ein anderes Format, zum Beispiel WebM oder eine reine Audiodatei (MP3, WAV, OGG).',
  mediaErrorAnalysis:
    'Der Song konnte nicht analysiert werden. Bitte versuche es erneut oder wähle eine andere Datei.',
  debugBass: 'Bass',
  debugMid: 'Mitten',
  debugHigh: 'Höhen',
  debugIntensity: 'Intensität',
  debugScrollSpeed: 'v (Scroll)',
  debugQuietThreshold: 'leise-Grenze',
  debugSkipIntro: 'Intro',
  debugSkipDensity: 'Dichte',
  debugSkipQuiet: 'leise',
  debugSkipGap: 'Abstand',
  debugForcedType: 'Typ erzwungen',
  debugBpm: '{bpm} BPM',
  debugNoTempo: 'kein Tempo',
  debugInfoTime: '{time} / {duration} s',
  debugInfoFps: '{fps} FPS',
  debugInfoIntensity: 'Intensität {value}',
  debugInfoQuiet: '(leise)',
  debugInfoSpeed: 'v {value} px/s',
  debugInfoObstacle: 'Hindernis {index}/{count}',
  debugInfoSeparator: ' · ',
  debugTypeFloor: 'Boden',
  debugTypeCeiling: 'Decke',
  debugTypeMiddle: 'Mitte',
  debugLabel: '{type} {time}s',
  debugLabelForced: '{type} {time}s erzwungen',
  debugPanelTitle: 'Strafen · Stufe {level}/{maxLevel}',
  debugImmortal: 'unsterblich',
  debugMeasuring: 'Messmodus',
  debugEffectLowCut: 'Bass-Cut',
  debugEffectMidCut: 'Mitten-Cut',
  debugEffectHighCut: 'Höhen-Cut',
  debugEffectLowpass: 'Tiefpass',
  debugEffectDistortion: 'Verzerrung',
  debugEffectPlaybackRate: 'Tempo',
  debugUnitDb: '{value} dB',
  debugUnitHz: '{value} Hz',
  debugUnitPercent: '{value} %',
  debugUnitFactor: '×{value}',
  debugHitDeath: '†',
  debugControlsSeparator: '  |  ',
  debugActionDebugPause: 'Debug-Pause',
  debugActionImmortal: 'unsterblich',
  debugActionMeasure: 'Messmodus',
  debugActionLog: 'Log speichern',
  debugActionTuning: 'Regler',
  debugActionSeek: 'Timeline: Klick/Ziehen',
  debugTuningGenerator: 'Levelgenerator (live)',
  debugTuningAnalysis: 'Analyse (per Knopf)',
  debugTuningPhysics: 'Physik (live)',
  debugTuningReset: 'Standard',
  debugPresetEasy: 'Leicht',
  debugPresetMedium: 'Mittel',
  debugPresetHard: 'Schwer',
  debugTuningAnalyze: 'neu analysieren',
  debugTuningAnalyzing: 'analysiere …',
  debugTuningAnalyzingPercent: 'analysiere … {percent} %',
  debugLoadTitle: 'Ladeweg',
  debugLoadReading: 'Datei lesen + dekodieren',
  debugLoadMixing: 'Mono mischen + Worker-Start',
  debugLoadFeatures: 'Frames / FFT',
  debugLoadOnsets: 'Onsets',
  debugLoadTempo: 'Tempo',
  debugLoadBands: 'Bänder + Intensität',
  debugLoadLevel: 'Level erzeugen',
  debugLoadTotal: 'gesamt',
  debugLoadPending: '·',
  debugLoadActive: '▶',
  debugLoadDone: '✓',
  debugLoadFailed: '✗',
  debugLoadMs: '{ms} ms',
  debugLoadPercent: '{percent} %',
  debugTuningNoSong: 'Erst einen Song laden.',
  debugTuningAnalysisFailed: 'Analyse fehlgeschlagen: {message}',
  debugSettingIntroSec: 'Intro (s)',
  debugSettingBeatStride: 'Dichte: jeder n-te Beat',
  debugSettingReactionMarginSec: 'Reaktionspuffer (s)',
  debugSettingMaxSameTypeInRow: 'max. gleicher Typ',
  debugSettingQuietIntensityThreshold: 'Leise-Grenze',
  debugSettingQuietBeatStride: 'Leise: jeder n-te Beat',
  debugSettingBeatSearchRadiusRatio: 'Beat-Suchradius',
  debugSettingOnsetThresholdRadiusSec: 'Onset-Fenster (s)',
  debugSettingOnsetThresholdFactor: 'Onset-Faktor',
  debugSettingOnsetThresholdOffset: 'Onset-Offset',
  debugSettingOnsetPeakRadiusSec: 'Onset-Peakradius (s)',
  debugSettingOnsetMinGapSec: 'Onset-Mindestabstand (s)',
  debugSettingMinTempoBpm: 'Tempo min (BPM)',
  debugSettingMaxTempoBpm: 'Tempo max (BPM)',
  debugSettingTempoPriorCenterBpm: 'Tempo-Vorzug (BPM)',
  debugSettingTempoPriorWidthOctaves: 'Vorzug-Breite (Okt.)',
  debugSettingTempoSmoothingRadiusSec: 'Tempo-Glättung (s)',
  debugSettingIntensitySmoothingRadiusSec: 'Intensität-Glättung (s)',
  debugSettingGravityPxPerSec2: 'Schwerkraft (px/s²)',
  debugSettingJumpVelocityPxPerSec: 'Sprung-Tempo (px/s)',
  debugSettingSlideDurationSec: 'Rutschdauer (s)',
  debugSettingAttackDurationSec: 'Angriffsdauer (s)',
  debugTuningSync: 'Sync (live)',
  debugSettingSyncOffsetSec: 'Sync-Versatz (s)',
  debugSyncLatency:
    'Latenz: Basis {base} ms · Ausgabe {output} ms · Zeitstempel {timestamp} ms · Ausgleich {applied} ms',
  debugSyncNoValue: '–',
  debugSyncTap: 'Tap-Versatz {median} ms ({count} Taps)',
  debugSyncNoTaps: 'Tap-Versatz: im Takt drücken',
  ratingPerfect: 'Perfekt',
  ratingGood: 'Gut',
};

/** One full set of user-facing texts; a missing or extra key fails to compile. */
export type Strings = Readonly<Record<keyof typeof STRINGS_DE, string>>;

/** English texts. */
const STRINGS_EN: Strings = {
  mainMenuTitle: 'Tape Stop',
  mainMenuStart: 'Start',
  pauseTitle: 'Paused',
  pauseResume: 'Resume',
  pauseRestart: 'Restart',
  pauseMainMenu: 'Main menu',
  gameOverTitle: 'Game Over',
  gameOverProgress: '{percent} % of the song completed',
  winTitle: 'You made it!',
  winResult: '{percent} % of the song completed · {lives} of {maxLives} lives left',
  controlsEntry: '{key} {action}',
  controlsSeparator: ' · ',
  controlsActionJump: 'jump',
  controlsActionSlide: 'slide',
  controlsActionAttack: 'attack',
  controlsActionPause: 'pause',
  controlsActionRestart: 'restart',
  controlsKeyEscape: 'Esc',
  mediaPickerLabel: 'Choose a song or video',
  mediaPickerHint: 'Supported formats: {formats}',
  mediaLoading: 'Loading file …',
  mediaLoadingDemo: 'Loading demo song …',
  mediaAnalyzing: 'Analyzing song …',
  mediaLoaded: 'Loaded: {fileName} ({duration})',
  mediaErrorUnsupportedType: 'This file type is not supported. Supported are: {formats}.',
  mediaErrorEmpty: 'The file is empty.',
  mediaErrorTooLarge: 'The file is too large. The maximum is {maxSizeMb} MB.',
  mediaErrorDecodeAudio:
    'The audio of this file could not be read. Please choose another file or format, for example MP3 or WAV.',
  mediaErrorDecodeVideo:
    'The audio track of this video file could not be read. Please choose another file or format, for example WebM or a plain audio file (MP3, WAV, OGG).',
  mediaErrorAnalysis: 'The song could not be analyzed. Please try again or choose another file.',
  debugBass: 'Bass',
  debugMid: 'Mids',
  debugHigh: 'Highs',
  debugIntensity: 'Intensity',
  debugScrollSpeed: 'v (scroll)',
  debugQuietThreshold: 'quiet threshold',
  debugSkipIntro: 'intro',
  debugSkipDensity: 'density',
  debugSkipQuiet: 'quiet',
  debugSkipGap: 'gap',
  debugForcedType: 'type forced',
  debugBpm: '{bpm} BPM',
  debugNoTempo: 'no tempo',
  debugInfoTime: '{time} / {duration} s',
  debugInfoFps: '{fps} FPS',
  debugInfoIntensity: 'Intensity {value}',
  debugInfoQuiet: '(quiet)',
  debugInfoSpeed: 'v {value} px/s',
  debugInfoObstacle: 'Obstacle {index}/{count}',
  debugInfoSeparator: ' · ',
  debugTypeFloor: 'Floor',
  debugTypeCeiling: 'Ceiling',
  debugTypeMiddle: 'Middle',
  debugLabel: '{type} {time}s',
  debugLabelForced: '{type} {time}s forced',
  debugPanelTitle: 'Penalties · level {level}/{maxLevel}',
  debugImmortal: 'immortal',
  debugMeasuring: 'measure mode',
  debugEffectLowCut: 'Bass cut',
  debugEffectMidCut: 'Mid cut',
  debugEffectHighCut: 'High cut',
  debugEffectLowpass: 'Lowpass',
  debugEffectDistortion: 'Distortion',
  debugEffectPlaybackRate: 'Tempo',
  debugUnitDb: '{value} dB',
  debugUnitHz: '{value} Hz',
  debugUnitPercent: '{value} %',
  debugUnitFactor: '×{value}',
  debugHitDeath: '†',
  debugControlsSeparator: '  |  ',
  debugActionDebugPause: 'debug pause',
  debugActionImmortal: 'immortal',
  debugActionMeasure: 'measure mode',
  debugActionLog: 'save log',
  debugActionTuning: 'tuning',
  debugActionSeek: 'Timeline: click/drag',
  debugTuningGenerator: 'Level generator (live)',
  debugTuningAnalysis: 'Analysis (on button)',
  debugTuningPhysics: 'Physics (live)',
  debugTuningReset: 'Default',
  debugPresetEasy: 'Easy',
  debugPresetMedium: 'Medium',
  debugPresetHard: 'Hard',
  debugTuningAnalyze: 're-analyze',
  debugTuningAnalyzing: 'analyzing …',
  debugTuningAnalyzingPercent: 'analyzing … {percent} %',
  debugLoadTitle: 'Loading steps',
  debugLoadReading: 'Read + decode file',
  debugLoadMixing: 'Mix to mono + start worker',
  debugLoadFeatures: 'Frames / FFT',
  debugLoadOnsets: 'Onsets',
  debugLoadTempo: 'Tempo',
  debugLoadBands: 'Bands + intensity',
  debugLoadLevel: 'Generate level',
  debugLoadTotal: 'total',
  debugLoadPending: '·',
  debugLoadActive: '▶',
  debugLoadDone: '✓',
  debugLoadFailed: '✗',
  debugLoadMs: '{ms} ms',
  debugLoadPercent: '{percent} %',
  debugTuningNoSong: 'Load a song first.',
  debugTuningAnalysisFailed: 'Analysis failed: {message}',
  debugSettingIntroSec: 'Intro (s)',
  debugSettingBeatStride: 'Density: every nth beat',
  debugSettingReactionMarginSec: 'Reaction margin (s)',
  debugSettingMaxSameTypeInRow: 'max. same type',
  debugSettingQuietIntensityThreshold: 'Quiet threshold',
  debugSettingQuietBeatStride: 'Quiet: every nth beat',
  debugSettingBeatSearchRadiusRatio: 'Beat search radius',
  debugSettingOnsetThresholdRadiusSec: 'Onset window (s)',
  debugSettingOnsetThresholdFactor: 'Onset factor',
  debugSettingOnsetThresholdOffset: 'Onset offset',
  debugSettingOnsetPeakRadiusSec: 'Onset peak radius (s)',
  debugSettingOnsetMinGapSec: 'Onset min. gap (s)',
  debugSettingMinTempoBpm: 'Tempo min (BPM)',
  debugSettingMaxTempoBpm: 'Tempo max (BPM)',
  debugSettingTempoPriorCenterBpm: 'Tempo preference (BPM)',
  debugSettingTempoPriorWidthOctaves: 'Preference width (oct.)',
  debugSettingTempoSmoothingRadiusSec: 'Tempo smoothing (s)',
  debugSettingIntensitySmoothingRadiusSec: 'Intensity smoothing (s)',
  debugSettingGravityPxPerSec2: 'Gravity (px/s²)',
  debugSettingJumpVelocityPxPerSec: 'Jump velocity (px/s)',
  debugSettingSlideDurationSec: 'Slide duration (s)',
  debugSettingAttackDurationSec: 'Attack duration (s)',
  debugTuningSync: 'Sync (live)',
  debugSettingSyncOffsetSec: 'Sync offset (s)',
  debugSyncLatency:
    'Latency: base {base} ms · output {output} ms · timestamp {timestamp} ms · applied {applied} ms',
  debugSyncNoValue: '–',
  debugSyncTap: 'Tap offset {median} ms ({count} taps)',
  debugSyncNoTaps: 'Tap offset: press along to the beat',
  ratingPerfect: 'Perfect',
  ratingGood: 'Good',
};

/** Text set per language. */
const STRINGS_BY_LANGUAGE: Readonly<Record<Language, Strings>> = {
  de: STRINGS_DE,
  en: STRINGS_EN,
};

/**
 * @param value - Language code from the URL or the browser.
 * @returns Whether the game has texts for this language.
 */
function isLanguage(value: string): value is Language {
  return Object.hasOwn(STRINGS_BY_LANGUAGE, value);
}

/**
 * Picks the language: ?lang= in the URL first, then the browser's preferred languages
 * in order, then the default. A settings menu (#18) can later replace this.
 *
 * @returns Language to show the game in.
 */
function detectLanguage(): Language {
  const fromQuery = new URLSearchParams(window.location.search).get(LANGUAGE_QUERY_PARAM);
  if (fromQuery !== null && isLanguage(fromQuery)) return fromQuery;
  for (const tag of navigator.languages) {
    const [base] = tag.toLowerCase().split(LANGUAGE_TAG_SEPARATOR);
    if (base !== undefined && isLanguage(base)) return base;
  }
  return DEFAULT_LANGUAGE;
}

/** Language the game runs in; fixed for the page load. */
export const LANGUAGE: Language = detectLanguage();

/** All user-facing texts in the current language, so a new language needs no code changes. */
export const STRINGS: Strings = STRINGS_BY_LANGUAGE[LANGUAGE];
