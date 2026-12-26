import type { Listed } from "./assistant";

/**
 * Bets on one match beyond who wins. They run through the escrow for bets in free words: both stake
 * the same, and after the match both sides report who was right.
 */
export const FACTS = ["goals", "both", "first", "half", "corners", "cards"] as const;
export type FactKey = (typeof FACTS)[number];

const MATCH = 3 * 3600; // a match and its stoppage time are over by then
const REPORT = 2 * 86_400;

/** Taken before kickoff, reported within two days after the match. */
export const factDeadlines = (m: Listed) => ({ joinBy: m.kickoff, decideBy: m.kickoff + MATCH + REPORT });
