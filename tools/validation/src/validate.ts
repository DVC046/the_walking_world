import { relative } from 'node:path';
import { validateContent } from './content.ts';
import { ROOT } from './paths.ts';

const problems = validateContent();
for (const p of problems) console.error(`✖ ${relative(ROOT, p.file).replaceAll('\\', '/')}: ${p.problem}`);
if (problems.length) {
  console.error(`\n${problems.length} content problem(s).`);
  process.exit(1);
}
console.log('✔ content valid');
