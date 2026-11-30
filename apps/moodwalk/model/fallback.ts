/**
 * Fallback switches (M20, R-APP2-24.4). With brightnessOnly, only the Brightness series is used.
 * With straightLine, the walkthrough moves in a straight line: Zone editing and the elevation field
 * are switched off (`effectiveFeatures`), and solids stay. Both are off by default.
 */
export type Fallback = { brightnessOnly: boolean; straightLine?: boolean };

export const FALLBACK: Fallback = { brightnessOnly: false };
