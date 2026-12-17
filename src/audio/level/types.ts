/** Kind of obstacle which action the player needs. */
export type ObstacleType = 'floor' | 'ceiling' | 'middle';

/** A single obstacle in a level: what arrives and when. */
export interface ObstacleSpawn {
  type: ObstacleType;
  /** Song time at which the player should press the key, i.e. the beat. */
  timeSec: number;
}

/** All obstacles of one song, ascending by time. */
export type LevelMap = readonly ObstacleSpawn[];

/** Why a beat did not become an obstacle. */
export type SkipReason = 'intro' | 'density' | 'quiet' | 'gap';

/** What the level generator did with one beat; recorded for the debug view. */
export type BeatDecision =
  | {
      timeSec: number;
      outcome: 'obstacle';
      type: ObstacleType;
      /** True if the band winner was swapped because of MAX_SAME_TYPE_IN_ROW. */
      isTypeForced: boolean;
    }
  | { timeSec: number; outcome: SkipReason };

/** Output of the level generator: the level and the reason for every beat. */
export interface GeneratedLevel {
  level: LevelMap;
  decisions: readonly BeatDecision[];
}
