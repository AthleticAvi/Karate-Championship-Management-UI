import { japaneseTerms, ladderMarks } from "./japaneseTerms.ts";

// The Arabic texts: the source language, whose keys type every t() call. `as const` keeps each
// value literal, so tsc checks a text's {{variables}} and a plural's count. The wording rules
// are in [texts] of README.md.
export const ar = {
  terms: {
    japanese: japaneseTerms,
    meaning: {
      aka: "الأحمر",
      ao: "الأزرق",
      yuko: "نقطة",
      wazaAri: "نقطتان",
      ippon: "ثلاث نقاط",
      senshu: "أفضلية النقطة الأولى",
      chui: "إنذار",
      hansokuChui: "إنذار أخير",
      hansoku: "استبعاد من المباراة",
      shikkaku: "استبعاد من البطولة",
      hajime: "بدء",
      yame: "توقف",
      hantei: "قرار الحكام",
      kiken: "انسحاب",
      hikiwake: "تعادل",
      bout: "مباراة",
      athlete: "لاعب",
      referee: "حكم",
      scorekeeper: "مسجّل النقاط",
      admin: "المشرف",
      winner: "الفائز",
      disqualification: "استبعاد",
      lead: "بفارق النقاط",
      points: "بالنقاط",
      doubleDisqualification: "استبعاد الطرفين",
    },
    mark: ladderMarks,
  },
  scoreboard: {
    paused: "إيقاف مؤقت",
    timeUp: "انتهى الوقت",
    voided: "أُلغيت المباراة",
    connectionLost: "انقطع الاتصال",
  },
} as const;
