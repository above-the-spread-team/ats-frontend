/**
 * League and tag color themes
 * Used for styling badges and UI elements
 */

// Every colour carries white text, so each one is at least 4.5:1 against white. Where the
// league's own colour is lighter than that (La Liga, Serie A, Europa League, …) this is the
// same hue, darkened. Keys are the English tag names the API sends.
export const TAG_COLORS: Record<string, string> = {
  "Premier League": "#391855",
  "La Liga": "#D7352D",
  "Serie A": "#2F63DF",
  Bundesliga: "#D30617",
  "Ligue 1": "#010201",
  "UEFA Champions League": "#0A0242",
  "UEFA Europa League": "#C2410C",
  "UEFA Europa Conference League": "#237A12",
  "Transfer News": "#1E7E3A",
  International: "#CF332E",
};

// The API translates league tags, so the colour lookup needs the translated names too — every
// league used to be the default grey in Chinese and Japanese.
const TRANSLATED_NAMES: Record<string, string> = {
  英格蘭足球超級聯賽: "Premier League",
  英格兰足球超级联赛: "Premier League",
  プレミアリーグ: "Premier League",
  西班牙足球甲級聯賽: "La Liga",
  西班牙足球甲级联赛: "La Liga",
  "ラ・リーガ": "La Liga",
  義大利足球甲級聯賽: "Serie A",
  意大利足球甲级联赛: "Serie A",
  セリエA: "Serie A",
  德國足球甲級聯賽: "Bundesliga",
  德国足球甲级联赛: "Bundesliga",
  ブンデスリーガ: "Bundesliga",
  法國足球甲級聯賽: "Ligue 1",
  法国足球甲级联赛: "Ligue 1",
  "リーグ・アン": "Ligue 1",
  歐洲冠軍聯賽: "UEFA Champions League",
  欧洲冠军联赛: "UEFA Champions League",
  UEFAチャンピオンズリーグ: "UEFA Champions League",
  歐足總歐洲聯賽: "UEFA Europa League",
  欧足总欧洲联赛: "UEFA Europa League",
  UEFAヨーロッパリーグ: "UEFA Europa League",
  歐洲協會聯賽: "UEFA Europa Conference League",
  欧洲协会联赛: "UEFA Europa Conference League",
  UEFAカンファレンスリーグ: "UEFA Europa Conference League",
  日本職業足球甲級聯賽: "J League",
  日本职业足球甲级联赛: "J League",
  Jリーグ: "J League",
};

const DEFAULT_COLOR = "#64648F";

/** The English tag name, whatever language the API answered in. */
export function englishTagName(tagName: string): string {
  return TRANSLATED_NAMES[tagName] ?? tagName;
}

/**
 * Get the color for a tag/league name
 * @param tagName - The name of the tag or league
 * @returns Hex color string
 */
export function getTagColor(tagName: string): string {
  return TAG_COLORS[englishTagName(tagName)] ?? DEFAULT_COLOR;
}
