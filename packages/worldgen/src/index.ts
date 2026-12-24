// The map (docs/systems/worldgen.md): hand-made modules of a region joined into a strip of cells along the
// colossus's route, with side modules that hold the sites, the spawn spots and the route itself (ADR 0012).
// Headless and deterministic. The fixed layout is M0.A2's; the seeded assembly arrives with M2.A6 and the fairness
// checks over many seeds with M3.A6.
export * from './assemble';
export * from './checks';
export * from './layout';
export * from './map';
export * from './orient';
export * from './print';
export * from './reach';
export * from './samples';
