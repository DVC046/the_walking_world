// The map (docs/systems/worldgen.md): hand-made modules of a region joined into a strip of cells along the
// colossus's route, with side modules that hold the sites, the spawn spots and the route itself (ADR 0012).
// Headless and deterministic. Maps by seed (M2.A6), the fixed layout for the samples; the checks hold over
// thousands of seeds (fairness.slow.test.ts, M3.A6).
export * from './assemble';
export * from './checks';
export * from './layout';
export * from './map';
export * from './orient';
export * from './print';
export * from './reach';
export * from './samples';
export * from './seeded';
