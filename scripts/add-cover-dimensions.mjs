// Writes coverImageWidth/coverImageHeight into each blog post's frontmatter
// so <img> gets width/height attributes → no layout shift when lazy images load.
// Idempotent: existing values are replaced. Run: node scripts/add-cover-dimensions.mjs
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const blogDir = join(root, 'src/content/blog');
const base = '/streetsurfclub-gh/'; // keep in sync with vite.config.ts base

for (const file of readdirSync(blogDir)) {
  if (!file.endsWith('.md')) continue;
  const path = join(blogDir, file);
  let md = readFileSync(path, 'utf8');

  const coverMatch = md.match(/^coverImage:\s*(.+)$/m);
  if (!coverMatch) continue;
  const src = coverMatch[1].trim().replace(/^["']|["']$/g, '');
  if (!src.startsWith(base)) continue;

  const imgPath = join(root, 'public', src.slice(base.length));
  let w, h;
  try {
    const out = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', imgPath], {
      encoding: 'utf8',
    });
    w = Number(out.match(/pixelWidth:\s*(\d+)/)?.[1]);
    h = Number(out.match(/pixelHeight:\s*(\d+)/)?.[1]);
  } catch {
    console.warn(`skip (unreadable): ${src}`);
    continue;
  }
  if (!w || !h) continue;

  md = md
    .replace(/^coverImageWidth:\s*\d+\s*$/m, '')
    .replace(/^coverImageHeight:\s*\d+\s*$/m, '')
    .replace(/^(coverImage:\s*.+)$/m, `$1\ncoverImageWidth: ${w}\ncoverImageHeight: ${h}`);
  writeFileSync(path, md);
  console.log(`${file}: ${w}x${h}`);
}
