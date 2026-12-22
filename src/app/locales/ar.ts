import { japaneseTerms, ladderMarks, languageNames } from "./japaneseTerms.ts";

// The Arabic texts: the source language, whose keys type every t() call. `as const` keeps each
// value literal, so tsc checks a text's {{variables}} and a plural's count. The wording rules
// are in [texts] of README.md.
export const ar = {
  languageNames,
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
    title: "لوحة النتائج",
    paused: "إيقاف مؤقت",
    timeUp: "انتهى الوقت",
    voided: "أُلغيت المباراة",
    connectionLost: "انقطع الاتصال",
  },
  control: {
    title: "لوحة التحكم",
    views: {
      label: "أقسام لوحة التحكم",
      scoring: "المباراة",
      admin: "الإعداد",
      settings: "الخيارات",
    },
    noBout: "لا توجد مباراة مختارة",
    signOut: "تسجيل الخروج",
  },
  settings: {
    language: "اللغة",
    leftSide: "الجهة على يسار لوحة النتائج",
    digits: {
      label: "أرقام لوحة النتائج",
      western: "عادية",
      easternArabic: "مشرقية",
    },
    nearEnd: {
      label: "تنبيه اقتراب النهاية (بالثواني المتبقية)",
      invalid: "يلزم إدخال عدد صحيح من الثواني بين {{min}} و{{max}}.",
    },
  },
  signIn: {
    title: "تسجيل الدخول",
    username: "اسم المستخدم",
    password: "كلمة المرور",
    submit: "تسجيل الدخول",
    pending: "جارٍ تسجيل الدخول…",
    usernameMissing: "يلزم إدخال اسم المستخدم.",
    passwordMissing: "يلزم إدخال كلمة المرور.",
    refused:
      "اسم المستخدم أو كلمة المرور غير صحيحة. يلزم التحقق منهما ثم المحاولة مرة أخرى.",
    unavailable:
      "تعذّر الوصول إلى النظام. يلزم التأكد من أنه يعمل ثم المحاولة مرة أخرى.",
    sessionRefused:
      "لم تعد بيانات الدخول مقبولة. يلزم تسجيل الدخول مرة أخرى للمتابعة.",
  },
} as const;
