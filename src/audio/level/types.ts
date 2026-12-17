/** Kind of obstacle which action the player needs. */
export type ObstacleType = 'floor' | 'ceiling' | 'middle';

/** A single obstacle in a level: what arrives and when. */
export interface ObstacleSpawn {
    type: ObstacleType;
  /** Song time at which the player should press the key, i.e. the beat. */
    timeSec:number;
}

/** All obstacles of one song, ascending by time. */
export type LevelMap = readonly ObstacleSpawn[];