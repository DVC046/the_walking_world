// The simulation (docs/architecture/technical-design.md#the-simulation): headless, deterministic, a fixed
// 60 Hz step (ADR 0002). A journey's map is a map, the content, a seed, a starting state and an input log.
// The world and the step arrive with card M0.A1, the Wayfarer's movement with M0.A3, the colossus walking its
// route with M0.A4, combat with M1, exploration with M2, the journey with M3 and progression with M4.
export {};
