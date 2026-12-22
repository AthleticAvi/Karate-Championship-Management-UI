import type { ar } from "./ar.ts";
import { japaneseTerms, ladderMarks } from "./japaneseTerms.ts";
import type { TextsLike } from "./textsLike.ts";

// The English texts. They hold the keys the Arabic texts hold, no more and no fewer: tsc fails
// here on a difference.
export const en = {
  terms: {
    japanese: japaneseTerms,
    meaning: {
      aka: "Red",
      ao: "Blue",
      yuko: "1 point",
      wazaAri: "2 points",
      ippon: "3 points",
      senshu: "First point advantage",
      chui: "Warning",
      hansokuChui: "Final warning",
      hansoku: "Disqualified from the bout",
      shikkaku: "Disqualified from the tournament",
      hajime: "Begin",
      yame: "Stop",
      hantei: "Judges' decision",
      kiken: "Withdrawal",
      hikiwake: "Draw",
      bout: "Bout",
      athlete: "Athlete",
      referee: "Referee",
      scorekeeper: "Scorekeeper",
      admin: "Admin",
      winner: "Winner",
      disqualification: "Disqualification",
      lead: "By points lead",
      points: "On points",
      doubleDisqualification: "Both disqualified",
    },
    mark: ladderMarks,
  },
  scoreboard: {
    paused: "Paused",
    timeUp: "Time up",
    voided: "Bout voided",
    connectionLost: "Connection lost",
  },
} as const satisfies TextsLike<typeof ar>;
