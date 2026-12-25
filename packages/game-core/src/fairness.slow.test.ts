// Fairness over thousands of seeds, shard 1 (card M3.A6): the checks are `fairness.fixtures.ts`; the shards
// `fairness.<n>.slow.test.ts` run beside this one on other cores.
import { fairnessShard } from './fairness.fixtures';

fairnessShard(0);
