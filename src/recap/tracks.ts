export interface Track {
  readonly id: string;
  readonly title: string;
  readonly artist: string;
  readonly file: string;
  /** 4/4 time with the first beat at 0:00; cards change on these bars */
  readonly bpm: number;
  readonly barsPerCard: number;
}

/** All are CC0, see assets/music/LICENSE.txt */
export const TRACKS: readonly Track[] = [
  {id: "disco", title: "Funky Disco Beats", artist: "Fupi", file: "funky-disco-beats.m4a", bpm: 110, barsPerCard: 4},
  {id: "funk", title: "Funked Up", artist: "Joth", file: "funked-up.m4a", bpm: 87, barsPerCard: 3},
];

/** Years take turns, so that neighbouring recaps sound different. Visitors can pick another track. */
export const defaultTrack = (year: number): Track => TRACKS[year % TRACKS.length]!;
