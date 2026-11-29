/**
 * TEMPORARY — shared by the on-demand ISR probe (src/instrumentation.ts, /api/zz-debug and
 * the unlinked /zz-isr-* routes). Delete all of them together once the probe is done.
 */
export const ZZ_DEBUG_KEY = "d2ce424375fc2844bc9b1f00";
/** Bumped per deployment so each probe run writes to fresh cache slots. */
export const ZZ_DEBUG_RUN = "r2";
