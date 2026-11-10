'use strict';
// Server-validated occupation BP is ephemeral. Never save the derived bonus on a robot.
const CAMP_LIMIT_TESTING = 3;
const CAMP_BP_PER_LEVEL = 5;
const CAMP_MAX_LEVEL = 10;
const ASCENSION_BP_STEP = 40;
const ASCENSION_CAP_PERCENT = 20;
function campLevel(value) { const n=Number(value);return Number.isInteger(n)?Math.max(1,Math.min(CAMP_MAX_LEVEL,n)):1; }
function campBP(level) {return campLevel(level)*CAMP_BP_PER_LEVEL;}
function ascension(baseBP,campBonus=0) {
 const base=Number.isFinite(baseBP)?Math.max(0,Math.trunc(baseBP)):0;
 const camps=Number.isFinite(campBonus)?Math.max(0,Math.trunc(campBonus)):0;
 const effectiveBP=base+camps;
 const percent=Math.min(ASCENSION_CAP_PERCENT,Math.floor(effectiveBP/ASCENSION_BP_STEP));
 return {baseBP:base,campBP:camps,effectiveBP,percent,multiplier:1+percent/100,nextMilestone:percent<ASCENSION_CAP_PERCENT?(Math.floor(effectiveBP/ASCENSION_BP_STEP)+1)*ASCENSION_BP_STEP:null};
}
module.exports={CAMP_LIMIT_TESTING,CAMP_BP_PER_LEVEL,CAMP_MAX_LEVEL,ASCENSION_BP_STEP,ASCENSION_CAP_PERCENT,campLevel,campBP,ascension};
