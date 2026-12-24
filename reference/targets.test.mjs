import test from 'node:test';
import assert from 'node:assert/strict';
import {lock,points,finish} from './targets.mjs';
const t=Date.parse('2026-12-21T23:50:00-05:00');
const plans=Array.from({length:5},(_,i)=>({night:'2026-12-'+(21+i),target:t+i*86400000,zone:'America/New_York'}));
test('future snapshot rejects edits',()=>{
 const frozen=lock(plans,t-1);
 assert.throws(()=>frozen[0].target=0);
 assert.throws(()=>lock(plans,t));
 assert.throws(()=>lock([...plans.slice(0,4),plans[0]],t-1));
});
test('midnight, grace boundaries and unknown',()=>{
 assert.deepEqual([-90,0,15,16,30,31,45,46,60,61].map(m=>points(t,t+m*60000)),[100,100,100,75,75,50,50,25,25,0]);
 assert.equal(points(t,null),null);
 assert.equal(points(t,Date.parse('2026-12-22T00:08:00-05:00')),75);
});
test('missing and withdrawal never block other finishers',()=>{
 const p=(id,x)=>({id,optedIn:true,results:[100,100,75,50,x]});
 const a=p('a',100), b=p('b',100), c=p('c',50);
 assert.deepEqual(finish([a,b,c,p('d',null),{...p('e',100),withdrawn:true},{...p('f',100),optedIn:false}]),[{id:'a',total:425,rank:1},{id:'b',total:425,rank:1},{id:'c',total:375,rank:3}]);
 assert.deepEqual(finish([a,p('d',null)]),[]);
});
