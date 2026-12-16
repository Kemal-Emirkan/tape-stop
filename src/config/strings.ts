/**
 * All user-facing texts, so a second language needs no code changes.
 * Placeholders in curly braces are replaced by the UI.
 */
export const STRINGS = {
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
  mediaPickerLabel: 'Song oder Video wählen',
  mediaPickerHint: 'Erlaubte Formate: {formats}',
  mediaLoading: 'Datei wird geladen …',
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
} as const;
