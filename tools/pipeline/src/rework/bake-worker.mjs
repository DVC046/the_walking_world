// One worker's share of a bake (bake.ts). Plain JavaScript: a worker thread does not inherit tsx, so it asks for it.
import { parentPort, workerData } from 'node:worker_threads';
import { register } from 'tsx/esm/api';

register();
const { bakePart } = await import('./bake.ts');
parentPort?.postMessage(bakePart(workerData));
