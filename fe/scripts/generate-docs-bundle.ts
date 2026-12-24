import fs from 'node:fs';
import path from 'node:path';
import { loadArticlesFromDisk } from '../src/lib/docs/loader';
import type { DocArticle, DocAudience } from '../src/lib/docs/schema';

const FE_ROOT = path.resolve(import.meta.dir, '..');
const OUTPUT_PATH = path.join(FE_ROOT, 'src', 'lib', 'docs', 'generated-docs.json');

const audiences: DocAudience[] = ['candidate', 'intern'];
const bundle: Record<DocAudience, DocArticle[]> = {
  candidate: [],
  intern: [],
};

for (const audience of audiences) {
  bundle[audience] = loadArticlesFromDisk(audience);
}

fs.writeFileSync(OUTPUT_PATH, `${JSON.stringify(bundle, null, 2)}\n`, 'utf8');

console.log(
  `[docs:bundle] Generated ${path.relative(FE_ROOT, OUTPUT_PATH)} (candidate=${bundle.candidate.length}, intern=${bundle.intern.length})`,
);
