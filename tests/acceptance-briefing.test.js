import test from 'node:test';
import assert from 'node:assert/strict';
import { estimateRange, normalizeBikeSelection, validateBikeSelection } from '../src/rules.js';
import { makeInitialState } from '../src/model.js';
import { reconcile, exportRequestsCSV, exportStateJSON } from '../src/queries.js';
import { SEED_REQUESTS, SEED_STATE } from '../src/seed.js';

test('aceptación briefing: conserva seed P-0005 y el próximo código es P-0006', async()=>{
 const {nextRequestCode}=await import('../src/rules.js');
 assert.equal(SEED_REQUESTS.length,5); assert.equal(SEED_REQUESTS.find(r=>r.id==='seed-1').code,'P-0005');
 assert.equal(SEED_STATE.commandsApplied.length,5); assert.equal(SEED_STATE.commandsRejected.length,1);
 assert.equal(SEED_STATE.proposals.length,2); assert.equal(SEED_STATE.actors.length,2);
 assert.equal(SEED_STATE.events.length,5); assert.equal(SEED_STATE.revision,6);
 assert.equal(nextRequestCode(SEED_REQUESTS),'P-0006');
});
test('aceptación: Ruta requiere 700c y normaliza al cambiar desde rodado 29',()=>{
 assert.equal(validateBikeSelection('Ruta','29').valid,false);
 assert.deepEqual(normalizeBikeSelection('Ruta','29'),{tipo:'Ruta',rodado:'700c'});
});
test('aceptación: puesta a punto hidráulica exacta 48.000–67.000',()=>assert.deepEqual(estimateRange('Puesta a punto',true),{minimum:48000,maximum:67000}));
test('exportaciones estructuradas generan formato y seed histórico concilia',()=>{
 const s=makeInitialState(SEED_STATE);
 assert.match(exportStateJSON(s),/P-0005/); assert.match(exportRequestsCSV(s),/P-0005/);
 assert.equal(reconcile(s).reconciled,true); assert.deepEqual(reconcile(s).missingCreateEvents,[]);
});

test('seed reforzado: 5 comandos aplicados con revisiones consecutivas y 1 rechazo sin evento',()=>{
 const s=makeInitialState(SEED_STATE);
 assert.deepEqual(s.commandsApplied.map(c=>c.expectedRevision),[1,2,3,4,5]);
 assert.deepEqual(s.commandsApplied.map(c=>c.command.expectedRevision),[1,2,3,4,5]);
 for (const c of s.commandsApplied) {
  assert.ok(c.type && c.entity && c.actorId && c.at && c.data && c.result);
  assert.equal(s.events.filter(e=>e.commandId===c.id).length,1);
 }
 const rejected=s.commandsRejected[0];
 assert.equal(rejected.status,'Rechazado');
 assert.equal(s.events.some(e=>e.commandId===rejected.id || e.requestId===rejected.data.requestId),false);
 assert.equal(s.revision,6);
 assert.deepEqual(new Set(s.actors.map(a=>a.id)),new Set(['actor-taller','actor-revisor']));
 assert.equal(s.proposals.find(p=>p.status==='Pendiente').decision,null);
 assert.equal(s.proposals.find(p=>p.status==='Rechazada').decidedBy,'actor-revisor');
 assert.equal(s.proposals.every(p=>p.requestId && p.baseRevision===6 && p.changes && p.reason && p.createdBy),true);
});
