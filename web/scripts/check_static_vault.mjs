// Run after next build. Only the build environment has the complete vault.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const { routes } = JSON.parse(readFileSync('.next/prerender-manifest.json', 'utf8'));
const expected = ['/', '/graph'];
for (const collection of ['briefs', 'people', 'companies', 'topics']) {
  expected.push(`/${collection}`);
  for (const file of readdirSync(`../${collection}`)) {
    if (file.endsWith('.md')) expected.push(`/${collection}/${file.slice(0, -3)}`);
  }
}

for (const path of expected) {
  assert.ok(routes[path], `Missing prerendered page: ${path}`);
  assert.equal(routes[path].initialRevalidateSeconds, false, `Timed revalidation on ${path}`);
}

const home = readFileSync('.next/server/app/index.html', 'utf8');
assert.doesNotMatch(home, /No brief yet/);
assert.match(home, /aria-label="Brief navigation"/);
console.log(`Verified ${expected.length} static vault pages and a populated homepage.`);
