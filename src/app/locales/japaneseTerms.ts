// The Kumite terms in Japanese, in Latin letters: the same in every language, so each language's
// texts take them from here. Shown beside the meaning, which each language writes itself.
export const japaneseTerms = {
  aka: "AKA",
  ao: "AO",
  yuko: "Yuko",
  wazaAri: "Waza-ari",
  ippon: "Ippon",
  senshu: "Senshu",
  chui: "Chui",
  hansokuChui: "Hansoku Chui",
  hansoku: "Hansoku",
  shikkaku: "Shikkaku",
  hajime: "Hajime",
  yame: "Yame",
  hantei: "Hantei",
  kiken: "Kiken",
  hikiwake: "Hikiwake",
} as const;

// Each language is named in itself, so it is found whatever language is showing.
export const languageNames = {
  ar: "العربية",
  en: "English",
} as const;

// The penalty ladder's step marks, the same in every language: C1, C2, then HC and H.
export const ladderMarks = {
  chui: "C{{number}}",
  hansokuChui: "HC",
  hansoku: "H",
} as const;
