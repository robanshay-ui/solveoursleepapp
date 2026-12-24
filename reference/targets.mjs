import assert from 'node:assert/strict';
export function lock(plans,now){
  assert.equal(plans.length,5);
  assert.ok(Number.isSafeInteger(now));
  const sorted=plans.map(({night,target,zone})=>{
    assert.match(night,/^\d{4}-\d{2}-\d{2}$/);
    assert.ok(Number.isSafeInteger(target)&&target>now);
    assert.ok(typeof zone==='string'&&zone.length>0);
    return Object.freeze({night,target,zone});
  }).sort((a,b)=>a.target-b.target);
  assert.equal(new Set(sorted.map(p=>p.night)).size,5);
  assert.equal(new Set(sorted.map(p=>p.target)).size,5);
  return Object.freeze(sorted);
}
export function points(target,actual){
  assert.ok(Number.isSafeInteger(target));
  if(actual==null)return null;
  assert.ok(Number.isSafeInteger(actual));
  const late=Math.ceil((actual-target)/60000);
  return late<=15?100:late<=30?75:late<=45?50:late<=60?25:0;
}
export function finish(players){
  assert.equal(new Set(players.map(p=>p.id)).size,players.length);
  const qualified=[];
  for(const p of players){
    if(!p.optedIn || p.withdrawn)continue;
    assert.equal(p.results.length,5);
    assert.ok(p.results.every(n=>n===null||[0,25,50,75,100].includes(n)));
    if(p.results.includes(null))continue;
    qualified.push({id:p.id,total:p.results.reduce((s,x)=>s+x,0)});
  }
  if(qualified.length<2)return [];
  qualified.sort((a,b)=>b.total-a.total);
  let rank=0;
  return qualified.map((p,i)=>{
    if(i===0||p.total!==qualified[i-1].total)rank=i+1;
    return {...p,rank};
  });
}
