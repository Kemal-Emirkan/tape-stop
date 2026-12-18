import { analyzeAudioBuffer } from '../audio/analysis/analyzeAudioBuffer';
import { generateLevel } from '../audio/level/generateLevel';
import type { PreparedSong } from '../audio/level/prepareSong';
import { DEFAULT_ANALYSIS_SETTINGS, type AnalysisSettings } from '../config/analysis';
import { DEFAULT_SYNC_SETTINGS, type SyncSettings } from '../config/audio';
import {
  ANALYSIS_SLIDERS,
  DEBUG_KEY_BINDINGS,
  GENERATOR_PRESETS,
  GENERATOR_SLIDERS,
  PHYSICS_SLIDERS,
  SYNC_SLIDERS,
  type TuningSliderSpec,
} from '../config/debug';
import {
  DEFAULT_LEVEL_GENERATOR_SETTINGS,
  type LevelGeneratorSettings,
} from '../config/levelGenerator';
import { STRINGS } from '../config/strings';
import type { Game } from '../game/Game';
import { DEFAULT_PHYSICS, type PhysicsSettings } from '../game/physics';
import { createScrollProfile } from '../game/scrollProfile';

/** Element the panel is built into; see index.html. */
const PANEL_ID = 'debug-tuning';

/** CSS class of a slider row whose value differs from the default; see index.html. */
const CHANGED_CLASS = 'changed';

/** CSS class of the button row below a slider group; see index.html. */
const BUTTONS_CLASS = 'buttons';

/** Converts a ratio (0–1) to percent. */
const PERCENT_PER_RATIO = 100;

const GENERATOR_LABELS: Readonly<Record<keyof LevelGeneratorSettings, string>> = {
  introSec: STRINGS.debugSettingIntroSec,
  beatStride: STRINGS.debugSettingBeatStride,
  reactionMarginSec: STRINGS.debugSettingReactionMarginSec,
  maxSameTypeInRow: STRINGS.debugSettingMaxSameTypeInRow,
  quietIntensityThreshold: STRINGS.debugSettingQuietIntensityThreshold,
  quietBeatStride: STRINGS.debugSettingQuietBeatStride,
  beatSearchRadiusRatio: STRINGS.debugSettingBeatSearchRadiusRatio,
};

const PRESET_LABELS: Readonly<Record<keyof typeof GENERATOR_PRESETS, string>> = {
  easy: STRINGS.debugPresetEasy,
  medium: STRINGS.debugPresetMedium,
  hard: STRINGS.debugPresetHard,
};

const ANALYSIS_LABELS: Readonly<Record<keyof AnalysisSettings, string>> = {
  onsetThresholdRadiusSec: STRINGS.debugSettingOnsetThresholdRadiusSec,
  onsetThresholdFactor: STRINGS.debugSettingOnsetThresholdFactor,
  onsetThresholdOffset: STRINGS.debugSettingOnsetThresholdOffset,
  onsetPeakRadiusSec: STRINGS.debugSettingOnsetPeakRadiusSec,
  onsetMinGapSec: STRINGS.debugSettingOnsetMinGapSec,
  minTempoBpm: STRINGS.debugSettingMinTempoBpm,
  maxTempoBpm: STRINGS.debugSettingMaxTempoBpm,
  tempoPriorCenterBpm: STRINGS.debugSettingTempoPriorCenterBpm,
  tempoPriorWidthOctaves: STRINGS.debugSettingTempoPriorWidthOctaves,
  tempoSmoothingRadiusSec: STRINGS.debugSettingTempoSmoothingRadiusSec,
  intensitySmoothingRadiusSec: STRINGS.debugSettingIntensitySmoothingRadiusSec,
};

const PHYSICS_LABELS: Readonly<Record<keyof PhysicsSettings, string>> = {
  gravityPxPerSec2: STRINGS.debugSettingGravityPxPerSec2,
  jumpVelocityPxPerSec: STRINGS.debugSettingJumpVelocityPxPerSec,
  slideDurationSec: STRINGS.debugSettingSlideDurationSec,
  attackDurationSec: STRINGS.debugSettingAttackDurationSec,
};

const SYNC_LABELS: Readonly<Record<keyof SyncSettings, string>> = {
  syncOffsetSec: STRINGS.debugSettingSyncOffsetSec,
};

/** Handle on a built slider group, to show values set from outside (e.g. a reset). */
interface SliderGroup<Key extends string> {
  section: HTMLElement;
  setValues: (values: Readonly<Record<Key, number>>) => void;
}

/**
 * @param step - Slider step.
 * @returns Decimal places that show every value of that step exactly.
 */
function decimalsForStep(step: number): number {
  return Math.max(0, Math.ceil(-Math.log10(step)));
}

/**
 * @param values - Current settings.
 * @param defaults - Configured settings.
 * @returns True if every value equals its default.
 */
function equalsDefaults<Key extends string>(
  values: Readonly<Record<Key, number>>,
  defaults: Readonly<Record<Key, number>>,
): boolean {
  return (Object.keys(defaults) as Key[]).every((key) => values[key] === defaults[key]);
}

/**
 * Builds a titled group of sliders, one per setting. Rows whose value differs from the
 * default are marked. Focus goes back to the page after each change, so the game keys
 * do not keep moving the slider.
 *
 * @param parent - Element the group is appended to.
 * @param title - Heading of the group.
 * @param specs - Range and step per setting.
 * @param labels - Display name per setting.
 * @param defaults - Configured value per setting; also the start value.
 * @param onInput - Called with every slider movement.
 * @returns The group, to set values from outside.
 */
function buildSliderGroup<Key extends string>(
  parent: HTMLElement,
  title: string,
  specs: Readonly<Record<Key, TuningSliderSpec>>,
  labels: Readonly<Record<Key, string>>,
  defaults: Readonly<Record<Key, number>>,
  onInput: (key: Key, value: number) => void,
): SliderGroup<Key> {
  const section = document.createElement('section');
  const heading = document.createElement('h3');
  heading.textContent = title;
  section.append(heading);

  const rows = new Map<Key, { row: HTMLElement; input: HTMLInputElement; output: HTMLElement }>();
  const show = (key: Key, value: number): void => {
    const parts = rows.get(key);
    if (parts === undefined) return;
    parts.input.value = String(value);
    parts.output.textContent = value.toFixed(decimalsForStep(specs[key].step));
    parts.row.classList.toggle(CHANGED_CLASS, value !== defaults[key]);
  };

  for (const key of Object.keys(specs) as Key[]) {
    const spec = specs[key];
    const row = document.createElement('label');
    const name = document.createElement('span');
    name.textContent = labels[key];
    const input = document.createElement('input');
    input.type = 'range';
    input.min = String(spec.min);
    input.max = String(spec.max);
    input.step = String(spec.step);
    const output = document.createElement('output');
    row.append(name, input, output);
    section.append(row);
    rows.set(key, { row, input, output });
    show(key, defaults[key]);

    input.addEventListener('input', () => {
      const value = Number(input.value);
      show(key, value);
      onInput(key, value);
    });
    input.addEventListener('change', () => input.blur());
  }

  parent.append(section);
  return {
    section,
    setValues: (values) => {
      for (const key of Object.keys(specs) as Key[]) show(key, values[key]);
    },
  };
}

/**
 * Adds a row of buttons below a slider group.
 *
 * @param section - Section of the group.
 * @param buttons - Label and click handler per button.
 * @returns The created buttons, in the same order.
 */
function addButtons(
  section: HTMLElement,
  buttons: readonly { label: string; onClick: () => void }[],
): HTMLButtonElement[] {
  const row = document.createElement('div');
  row.className = BUTTONS_CLASS;
  const created = buttons.map(({ label, onClick }) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('click', () => {
      onClick();
      button.blur();
    });
    row.append(button);
    return button;
  });
  section.append(row);
  return created;
}

/**
 * Debug panel with sliders for the level generator, the analysis, the player physics and
 * the audio sync. Sync values apply live and need no new level.
 * Generator and physics apply live: the level is generated again (once per frame at most)
 * and the obstacles in view are rebuilt. Analysis values apply with "analyze again", which
 * runs the worker on the loaded song. Settings stay across restarts and new songs.
 */
export class DebugTuning {
  private generator: LevelGeneratorSettings = { ...DEFAULT_LEVEL_GENERATOR_SETTINGS };
  private analysis: AnalysisSettings = { ...DEFAULT_ANALYSIS_SETTINGS };
  private physics: PhysicsSettings = { ...DEFAULT_PHYSICS };

  /** Song as last published, with the level for the current settings; null without a song. */
  private song: PreparedSong | null = null;

  /** Set by slider movements; the level is generated again in the next update. */
  private isRegeneratePending = false;

  /** Counts analysis runs; a result whose run is no longer the latest is dropped. */
  private analysisRun = 0;

  private readonly panel: HTMLElement;
  private readonly analyzeButton: HTMLButtonElement;
  private readonly status: HTMLElement;

  /**
   * Builds the panel (hidden until the tuning key is pressed).
   *
   * @param game - Game that receives new physics.
   * @param onSongChange - Called with the song and its new level whenever the level changed,
   *   plus the quiet threshold the debug views should draw.
   * @param onSyncChange - Called with the new sync values whenever a sync slider moved.
   */
  constructor(
    private readonly game: Game,
    private readonly onSongChange: (song: PreparedSong, quietThreshold: number) => void,
    onSyncChange: (sync: Readonly<SyncSettings>) => void,
  ) {
    const panel = document.getElementById(PANEL_ID);
    if (panel === null) throw new Error('Debug tuning panel not found');
    this.panel = panel;

    const generatorGroup = buildSliderGroup(
      panel,
      STRINGS.debugTuningGenerator,
      GENERATOR_SLIDERS,
      GENERATOR_LABELS,
      DEFAULT_LEVEL_GENERATOR_SETTINGS,
      (key, value) => {
        this.generator = { ...this.generator, [key]: value };
        this.isRegeneratePending = true;
      },
    );
    const applyGenerator = (values: Partial<LevelGeneratorSettings>): void => {
      this.generator = { ...DEFAULT_LEVEL_GENERATOR_SETTINGS, ...values };
      generatorGroup.setValues(this.generator);
      this.isRegeneratePending = true;
    };
    addButtons(generatorGroup.section, [
      ...(Object.keys(GENERATOR_PRESETS) as (keyof typeof GENERATOR_PRESETS)[]).map((preset) => ({
        label: PRESET_LABELS[preset],
        onClick: () => applyGenerator(GENERATOR_PRESETS[preset]),
      })),
      { label: STRINGS.debugTuningReset, onClick: () => applyGenerator({}) },
    ]);

    const physicsGroup = buildSliderGroup(
      panel,
      STRINGS.debugTuningPhysics,
      PHYSICS_SLIDERS,
      PHYSICS_LABELS,
      DEFAULT_PHYSICS,
      (key, value) => this.applyPhysics({ ...this.physics, [key]: value }),
    );
    addButtons(physicsGroup.section, [
      {
        label: STRINGS.debugTuningReset,
        onClick: () => {
          physicsGroup.setValues(DEFAULT_PHYSICS);
          this.applyPhysics({ ...DEFAULT_PHYSICS });
        },
      },
    ]);

    let sync: SyncSettings = { ...DEFAULT_SYNC_SETTINGS };
    const syncGroup = buildSliderGroup(
      panel,
      STRINGS.debugTuningSync,
      SYNC_SLIDERS,
      SYNC_LABELS,
      DEFAULT_SYNC_SETTINGS,
      (key, value) => {
        sync = { ...sync, [key]: value };
        onSyncChange(sync);
      },
    );
    addButtons(syncGroup.section, [
      {
        label: STRINGS.debugTuningReset,
        onClick: () => {
          sync = { ...DEFAULT_SYNC_SETTINGS };
          syncGroup.setValues(sync);
          onSyncChange(sync);
        },
      },
    ]);

    const analysisGroup = buildSliderGroup(
      panel,
      STRINGS.debugTuningAnalysis,
      ANALYSIS_SLIDERS,
      ANALYSIS_LABELS,
      DEFAULT_ANALYSIS_SETTINGS,
      (key, value) => {
        this.analysis = { ...this.analysis, [key]: value };
      },
    );
    const [analyzeButton] = addButtons(analysisGroup.section, [
      { label: STRINGS.debugTuningAnalyze, onClick: () => void this.reanalyze() },
      {
        label: STRINGS.debugTuningReset,
        onClick: () => {
          this.analysis = { ...DEFAULT_ANALYSIS_SETTINGS };
          analysisGroup.setValues(this.analysis);
        },
      },
    ]);
    if (analyzeButton === undefined) throw new Error('Analyze button was not created');
    this.analyzeButton = analyzeButton;

    this.status = document.createElement('p');
    this.status.setAttribute('role', 'status');
    analysisGroup.section.append(this.status);

    window.addEventListener('keydown', (e) => {
      if (e.repeat || e.code !== DEBUG_KEY_BINDINGS.tuning) return;
      this.panel.hidden = !this.panel.hidden;
    });
  }

  /**
   * Takes over a newly loaded song and builds its level with the current settings.
   * If the analysis was tuned, the song is analyzed again with those values right away.
   *
   * @param song - Loaded song, or null after a failed load.
   */
  setSong(song: PreparedSong | null): void {
    this.song = song;
    // Drops a running analysis of the previous song.
    this.analysisRun++;
    this.setAnalyzing(false);
    this.status.textContent = '';
    if (song === null) return;

    this.regenerate();
    if (!equalsDefaults(this.analysis, DEFAULT_ANALYSIS_SETTINGS)) void this.reanalyze();
  }

  /** Generates the level again if a slider moved since the last frame; call once per frame. */
  update(): void {
    if (!this.isRegeneratePending) return;
    this.isRegeneratePending = false;
    this.regenerate();
  }

  /**
   * Hands new physics to the game; the level follows, because the minimum gap
   * between obstacles depends on the action durations.
   *
   * @param physics - New physics.
   */
  private applyPhysics(physics: PhysicsSettings): void {
    this.physics = physics;
    this.game.setPhysics(physics);
    this.isRegeneratePending = true;
  }

  /** Builds the level of the current song with the current settings and publishes it. */
  private regenerate(): void {
    if (this.song === null) return;
    const generated = generateLevel(this.song.analysis, this.generator, this.physics);
    this.song = { ...this.song, ...generated };
    this.onSongChange(this.song, this.generator.quietIntensityThreshold);
  }

  /** Analyzes the current song again with the tuned values, then builds its level. */
  private async reanalyze(): Promise<void> {
    if (this.song === null) {
      this.status.textContent = STRINGS.debugTuningNoSong;
      return;
    }
    const run = ++this.analysisRun;
    const { audioBuffer } = this.song.media;
    this.setAnalyzing(true);
    this.status.textContent = '';

    try {
      const analysis = await analyzeAudioBuffer(audioBuffer, this.analysis, (stage, ratio) => {
        if (stage !== 'features' || run !== this.analysisRun) return;
        this.analyzeButton.textContent = STRINGS.debugTuningAnalyzingPercent.replace(
          '{percent}',
          Math.round(ratio * PERCENT_PER_RATIO).toString(),
        );
      });
      if (run !== this.analysisRun || this.song === null) return;
      // The scroll speed follows the new intensity curve.
      const scrollProfile = createScrollProfile(analysis.intensity, analysis.timing);
      this.song = { ...this.song, analysis, scrollProfile };
      this.regenerate();
    } catch (error) {
      if (run !== this.analysisRun) return;
      const message = error instanceof Error ? error.message : String(error);
      this.status.textContent = STRINGS.debugTuningAnalysisFailed.replace('{message}', message);
    } finally {
      if (run === this.analysisRun) this.setAnalyzing(false);
    }
  }

  /**
   * Shows whether an analysis is running and blocks a second start meanwhile.
   *
   * @param isAnalyzing - True while the worker runs.
   */
  private setAnalyzing(isAnalyzing: boolean): void {
    this.analyzeButton.disabled = isAnalyzing;
    this.analyzeButton.textContent = isAnalyzing
      ? STRINGS.debugTuningAnalyzing
      : STRINGS.debugTuningAnalyze;
  }
}
