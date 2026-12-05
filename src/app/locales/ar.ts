// The Arabic texts: the source language, whose keys type every t() call. `as const` keeps each
// value literal, so tsc checks a text's {{variables}} and a plural's count. Texts come with the
// design; none is written here until then.
export const ar = {} as const;
