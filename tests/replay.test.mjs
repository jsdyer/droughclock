import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readArchive,streak,chooseWinner,monthAt} from '../web/replay.mjs';

const read=file=>JSON.parse(readFileSync('web/'+file));
const config=read('config.json');
const fixed=read('data/duel-2026-11.json');
const archive=readArchive(fixed);
const runAt=id=>streak(archive.keys.map(k=>archive.value({id},k)),1);

test('five rounds compare observed runs on the 59 fixed maps',()=>{
 assert.equal(archive.keys.length,59);
 assert.deepEqual(fixed.rounds,config.rounds);
 const expected=[[18,23],[12,10],[8,8],[7,12],[15,6]];
 assert.deepEqual(fixed.rounds.map(pair=>pair.map(id=>runAt(id).best)),expected);
 assert.deepEqual(fixed.rounds.map(pair=>chooseWinner(...pair.map(runAt))),[1,0,2,1,0]);
 const a=runAt(5989045),b=runAt(5990579);
 assert.deepEqual([archive.keys[a.start],archive.keys[a.end],a.counts.at(-1)],['2025-06','2026-11',18]);
 assert.deepEqual([archive.keys[b.start],archive.keys[b.end],b.counts.at(-1)],['2022-09','2024-07',9]);
 assert.equal(b.counts[archive.keys.indexOf('2024-07')],23);
 assert.ok(!fixed.rounds.flat().some(id=>runAt(id).lost));
});
test('a fixed point uses its own position even if a full map is reordered',()=>{
 assert.equal(archive.value({id:5989045,i:999},'2026-11'),'2');
 assert.equal(archive.value({id:123456},'2026-11'),'?');
 const toy=readArchive({places:[[10],[3]],series:{'2030-01':{values:'14'},'2030-03':{values:'12'}}});
 assert.equal(toy.value({id:3,i:0},'2030-01'),'4');
 assert.equal(toy.value({id:3},'2030-02'),'?');
});
test('missing data break runs, dots and D0 stay distinct, ties use latest end',()=>{
 const raw=Array.from('12.0?1122');
 const r=streak(raw,1);
 assert.deepEqual(r.counts,[1,2,0,0,null,1,2,3,4]);
 assert.deepEqual([r.best,r.start,r.end,r.lost],[4,5,8,1]);
 assert.deepEqual(streak(raw,2).counts,[0,1,0,0,null,0,0,1,2]);
 assert.equal(chooseWinner(r,r),null);
 assert.equal(streak(Array.from('11?11'),1).end,4);
 assert.equal(streak(raw,3).start,-1);
});
test('strip selects the correct month at the centre and edges',()=>{
 assert.deepEqual([-3,0,37,100,200,380].map(x=>monthAt(x,200,12)),[0,0,2,6,11,11]);
});
