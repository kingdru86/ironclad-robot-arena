import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile('public/game/game.js', 'utf8');
const start = source.indexOf("let pilot=0,");
const end = source.indexOf('\n', source.indexOf('pilot=Number(entryCharacter);', start));
const entry = source.slice(start, end);
for (const [query, expected] of [['', 0], ['?pilot=0', 0], ['?pilot=1', 1], ['?pilot=2', 2], ['?pilot=-1', 0], ['?pilot=4', 0], ['?pilot=2.5', 0], ['?pilot=NaN', 0]]) {
  const context = vm.createContext({ location: { search: query }, URLSearchParams });
  vm.runInContext(entry, context);
  assert.equal(vm.runInContext('pilot', context), expected, query);
}
console.log('PASS: character entry selects valid slots and rejects invalid input.');
