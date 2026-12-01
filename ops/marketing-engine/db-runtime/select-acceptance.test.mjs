import test from "node:test";
import assert from "node:assert/strict";
import {selectAcceptance} from "./select-acceptance.mjs";
const valid={environment:"preview",branch:"ops/naksharix-marketing-engine-20261130",sha:"a".repeat(40),permitMatches:true};
test("exact preview permit selects finite worker",()=>assert.equal(selectAcceptance(valid),"credit-only-acceptance.mjs"));
test("all nonmatching or absent permit states select offline acceptance",()=>{for(const patch of [{environment:"production"},{branch:"main"},{sha:"bad"},{permitMatches:false},{permitMatches:null},{permitMatches:1}])assert.equal(selectAcceptance({...valid,...patch}),"acceptance.mjs")});
