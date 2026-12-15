import test from 'node:test';
import assert from 'node:assert/strict';
import {scanRoleAllowed,requireScanOwner} from '../api/_knowledge/scan-access.mjs';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const ctx=vm.createContext({});vm.runInContext(readFileSync(new URL('../js/unit-conversion.js',import.meta.url),'utf8')+'\nthis.units=veUnits;',ctx);
test('scan role fails closed',async()=>{for(const role of ['regular','beta','admin',null])assert.equal(scanRoleAllowed([{role}]),false);assert.equal(scanRoleAllowed([{role:'owner'}]),true);assert.equal(scanRoleAllowed([]),false);assert.equal(scanRoleAllowed([{role:'owner'},{role:'beta'}]),false);assert.equal(await requireScanOwner({quotaUrl:'https://example.test',quotaKey:'test',account:{id:'1'},fetcher:async()=>{throw Error('offline');}}),false);});
test('unit notation and case sensitivity',()=>{const u=ctx.units;assert.equal(u.chain('470 nF'),'470 nF = 0.47 µF = 4.7 × 10⁻⁷ F');assert.equal(u.chain('3x10^-6 F'),'3 × 10⁻⁶ F = 3 µF');assert.equal(u.parse('1 MW').value,1e6);assert.equal(u.parse('1 mW').value,.001);assert.equal(u.fromText('470 nF capacitor, 60 Hz').length,1);});

test('compound and area conversions, percent, and dimensions',()=>{const u=ctx.units;assert.equal(u.chain('200 mm²'),'200 mm² = 2 cm² = 2 × 10⁻⁴ m²');assert.equal(u.chain('2 kWh'),'2 kWh = 7.2 MJ = 7.2 × 10⁶ J');assert.equal(u.chain('25 mA'),'25 mA = 25000 µA = 2.5 × 10⁻² A');assert.equal(u.chain('80%'),'80% = 0.8');assert.equal(u.fromText('9.81 m/s²').length,0);assert.ok(Math.abs(u.parse('1800 rpm').value-60*Math.PI)<1e-10);assert.equal(u.parse('1 mW').value,.001);assert.equal(u.parse('1 MW').value,1e6);});
