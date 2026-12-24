# 0007 · WebGPURenderer and TSL, with a WebGL 2 fallback

- Status: accepted (2026-12-24) · Supersedes: — · Superseded by: —

## Context

The look rests on glowing energy channels, a pulsing core, many instanced Hollow and atmospheric light. WebGPU is in most
current browsers, not all.

## Decision

three.js `WebGPURenderer` with materials in TSL; the same renderer falls back to WebGL 2 where WebGPU is missing. The title
probes the backend; `?gl=webgl2` forces the fallback and has its own e2e project.

## Consequences

- One material library for both backends; no hand-written GLSL.
- Every visual is checked on the fallback too.
- three.js loads lazily behind the first canvas, so the shell stays small.
