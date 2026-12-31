import { readFileSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';

const files = readdirSync(import.meta.dirname).filter(name => name.endsWith('.integration.test.ts'));

/** Integration files share one database and run in parallel, so none may empty a table. */
it('never deletes a whole table in an integration test', () => {
  expect(files.length).toBeGreaterThan(0);
  const unscoped = files.flatMap(name =>
    [...readFileSync(`${import.meta.dirname}/${name}`, 'utf8').matchAll(/\.delete\([\w.]+\)(?!\s*\.where\()/g)]
      .map(match => `${name}: ${match[0]}`)
  );
  expect(unscoped).toEqual([]);
});
