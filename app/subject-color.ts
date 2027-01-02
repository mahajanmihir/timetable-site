export type SubjectTheme = {
  /** Accent colour for timeline spines and dots */
  swatch: string;
  /** Dark green background for the live "In class now" rectangle, unique per subject */
  liveBg: string;
  /** Primary text on liveBg */
  liveInk: string;
  /** Secondary text on liveBg */
  liveMuted: string;
  /** Highlight bar / countdown / beacon accent on liveBg */
  liveAccent: string;
};

const ink = '#faf8ef';
const accent = '#f4b164';

// Every live card stays in the sample's dark-green family, with a distinct
// shade for each subject so you can tell at a glance what class is running.
const themes: Record<string, SubjectTheme> = {
  UCB009: {
    swatch: '#ba7840',
    liveBg: '#1f2e27', // Chemistry — sample green
    liveInk: ink,
    liveMuted: '#b7c6b9',
    liveAccent: accent,
  },
  UEN008: {
    swatch: '#56846e',
    liveBg: '#153b35', // Energy and Environment — deep spruce
    liveInk: ink,
    liveMuted: '#afd0c9',
    liveAccent: accent,
  },
  UES013: {
    swatch: '#727db2',
    liveBg: '#1b3a2d', // Electrical & Electronics — forest green
    liveInk: ink,
    liveMuted: '#b7d0c2',
    liveAccent: accent,
  },
  UES103: {
    swatch: '#a66581',
    liveBg: '#163d27', // Programming — emerald green
    liveInk: ink,
    liveMuted: '#b3d1bf',
    liveAccent: accent,
  },
  UMA022: {
    swatch: '#978038',
    liveBg: '#2c3c22', // Calculus — olive green
    liveInk: ink,
    liveMuted: '#cbd4b5',
    liveAccent: accent,
  },
  UES101: {
    swatch: '#497ba0',
    liveBg: '#1a3b38', // Engineering Drawing — teal green
    liveInk: ink,
    liveMuted: '#b2d1cc',
    liveAccent: accent,
  },
  UMA023: {
    swatch: '#8977aa',
    liveBg: '#303d20', // Differential Equations — moss green
    liveInk: ink,
    liveMuted: '#d0d6b4',
    liveAccent: accent,
  },
  UES102: {
    swatch: '#9c6653',
    liveBg: '#243a22', // Manufacturing — pine green
    liveInk: ink,
    liveMuted: '#c2d3b8',
    liveAccent: accent,
  },
  UHU003: {
    swatch: '#5e8446',
    liveBg: '#354028', // Professional Communication — sage green
    liveInk: ink,
    liveMuted: '#d0d8bc',
    liveAccent: accent,
  },
  UPH013: {
    swatch: '#257a6b',
    liveBg: '#183b33', // Physics — spruce green
    liveInk: ink,
    liveMuted: '#b0cfc8',
    liveAccent: accent,
  },
};

const fallbackTheme: SubjectTheme = {
  swatch: '#526359',
  liveBg: '#1f2e27',
  liveInk: ink,
  liveMuted: '#b7c6b9',
  liveAccent: accent,
};

export const subjectTheme = (code: string): SubjectTheme => themes[code] ?? fallbackTheme;
export const subjectColor = (code: string): string => subjectTheme(code).swatch;
