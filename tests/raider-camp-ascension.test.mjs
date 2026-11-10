import test from 'node:test';
import assert from 'node:assert/strict';
import rules from '../lib/raider-camp-ascension.js';
test('Ascension grants one percent per complete 40 effective BP, capped at 20',()=>{
 assert.deepEqual([0,39,40,200,400,500,780,800,1000].map(bp=>rules.ascension(bp).percent),[0,0,1,5,10,12,19,20,20]);
});
test('temporary camp BP can unlock and revoke a tier without changing base BP',()=>{
 assert.deepEqual(rules.ascension(375,25),{baseBP:375,campBP:25,effectiveBP:400,percent:10,multiplier:1.1,nextMilestone:440});
 assert.equal(rules.ascension(375).percent,9);
});
test('camp BP and level are bounded, test ownership limit is three',()=>{
 assert.equal(rules.CAMP_LIMIT_TESTING,3);
 assert.equal(rules.campBP(1),5);assert.equal(rules.campBP(10),50);
 assert.equal(rules.campBP(999),50);assert.equal(rules.campBP(-1),5);
});
