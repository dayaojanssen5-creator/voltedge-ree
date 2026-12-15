import test from 'node:test';
import assert from 'node:assert/strict';
import {scanRoleAllowed,requireScanOwner} from '../api/_knowledge/scan-access.mjs';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const ctx=vm.createContext({});vm.runInContext(readFileSync(new URL('../js/unit-conversion.js',import.meta.url),'utf8')+'\nthis.units=veUnits;',ctx);
test('scan role fails closed',async()=>{for(const role of ['regular','beta','admin',null])assert.equal(scanRoleAllowed([{role}]),false);assert.equal(scanRoleAllowed([{role:'owner'}]),true);assert.equal(scanRoleAllowed([]),false);assert.equal(scanRoleAllowed([{role:'owner'},{role:'beta'}]),false);assert.equal(await requireScanOwner({quotaUrl:'https://example.test',quotaKey:'test',account:{id:'1'},fetcher:async()=>{throw Error('offline');}}),false);});
test('unit notation and case sensitivity',()=>{const u=ctx.units;assert.equal(u.chain('470 nF'),'470 nF = 0.47 µF = 4.7 × 10⁻⁷ F');assert.equal(u.chain('3x10^-6 F'),'3 × 10⁻⁶ F = 3 µF');assert.equal(u.parse('1 MW').value,1e6);assert.equal(u.parse('1 mW').value,.001);assert.equal(u.fromText('470 nF capacitor, 60 Hz').length,1);});
