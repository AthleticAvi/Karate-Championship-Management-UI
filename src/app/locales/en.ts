import type { ar } from "./ar.ts";
import { japaneseTerms, ladderMarks, languageNames } from "./japaneseTerms.ts";
import type { TextsLike } from "./textsLike.ts";

// The English texts. They hold the keys the Arabic texts hold, no more and no fewer: tsc fails
// here on a difference.
export const en = {
  languageNames,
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
    title: "Scoreboard",
    paused: "Paused",
    timeUp: "Time up",
    voided: "Bout voided",
    connectionLost: "Connection lost",
  },
  control: {
    title: "Control panel",
    views: {
      label: "Control panel sections",
      scoring: "Bout",
      admin: "Setup",
      settings: "Settings",
    },
    noBout: "No bout chosen",
    signOut: "Sign out",
  },
  settings: {
    language: "Language",
    leftSide: "Side on the left of the scoreboard",
    digits: {
      label: "Scoreboard digits",
      western: "Western",
      easternArabic: "Eastern Arabic",
    },
    nearEnd: {
      label: "Clock warning (seconds left)",
      invalid: "Enter a whole number of seconds from {{min}} to {{max}}.",
    },
  },
  signIn: {
    title: "Sign in",
    username: "Username",
    password: "Password",
    submit: "Sign in",
    pending: "Signing in…",
    usernameMissing: "Enter the username.",
    passwordMissing: "Enter the password.",
    refused:
      "The username or password is not right. Check both, then try again.",
    unavailable:
      "The system did not answer. Check that it is running, then try again.",
    sessionRefused:
      "These sign-in details are no longer accepted. Sign in again to continue.",
  },
} as const satisfies TextsLike<typeof ar>;
