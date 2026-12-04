import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const script = html.match(/<script type="module">([\s\S]*?)<\/script>/)[1];
const now = Date.parse('2026-11-16T10:00:00+01:00');
class FixedDate extends Date {
 constructor(...args) { super(...(args.length ? args : [now])); }
 static now() { return now; }
}
function app() {
 const driver = {report:null};
 const code = script.replace(/^boot\(\);$/m,'') + `
 overlay = html => {driver.report=html};
 ({S,smartSigningRows,openSmartSigning,marketView})
 `;
 return {...runInNewContext(code,{Date:FixedDate,driver,document:{addEventListener() {}},localStorage:{getItem(){return null}},setInterval(){}}),driver};
}
const listing = (id, fields={}) => ({
 id, name:id, position:4, team:'Club', listing:'listing-'+id, listingType:'marketPlayerLeague',
 price:4_000_000, value:4_500_000, points:50, average:4, recent:5, prob:90, status:'ok', form:[], ...fields
});
const playerIds = rows => Array.from(rows,row=>row.p.id);
test('Fichaje inteligente uses affordable active listings and displays advice only', () => {
 const {S,smartSigningRows,openSmartSigning,marketView,driver} = app();
 S.teamId='mine'; S.balance=7_000_000; S.marketTab='league'; S.leagueLoading=false;
 S.roster = [1,2,2,2,2,3,3,3,3,4].map((position,i)=>listing('own-'+i,{position,listing:''}));
 S.market = [
  listing('target'),
  listing('too-expensive',{value:7_500_000}),
  listing('expired',{expires:'2026-11-15T00:00:00Z'}),
  listing('injured',{status:'injured'}),
  listing('without-listing',{listing:''}),
 ];
 assert.deepEqual(playerIds(smartSigningRows()),['target']);
 assert.match(marketView(),/data-action="smart-signing"/);
 openSmartSigning();
 assert.match(driver.report,/Fichaje inteligente/);
 assert.match(driver.report,/data-smart-signing-player="target"/);
 assert.match(driver.report,/Puja mínima/);
 assert.match(driver.report,/Saldo restante/);
 assert.match(driver.report,/Completa el once/);
 assert.doesNotMatch(driver.report,/data-action="(?:bid|purchase|buy|offer)\b/);
 S.privateErrors=['No se pudo cargar el mercado.'];
 assert.equal(smartSigningRows().length,0);
 openSmartSigning();
 assert.match(driver.report,/No se pudo actualizar el mercado/);
 S.privateErrors=[]; S.balance=null;
 assert.equal(smartSigningRows().length,0);
});


test('Fichaje inteligente explica quién saldría del once y distingue saldo desconocido', () => {
 const {S,smartSigningRows,openSmartSigning,driver} = app();
 S.teamId='mine'; S.balance=7_000_000; S.marketTab='league'; S.leagueLoading=false;
 S.roster = [1,2,2,2,2,3,3,3,3,4,4].map((position,i)=>listing('own-'+i,{position,listing:'',average:1,recent:1}));
 S.market = [listing('upgrade',{average:8,recent:9}),listing('doubtful',{average:7,status:'doubtful'}),listing('not-better',{average:0,recent:0})];
 assert.deepEqual(playerIds(smartSigningRows()),['upgrade']);
 openSmartSigning();
 assert.match(driver.report,/Cambio de esquema: 4-4-2 → 4-3-3/);
 S.locked = ['own-1','own-2','own-3','own-4','own-5','own-6','own-7','own-8'];
 openSmartSigning();
 assert.match(driver.report,/Entraría por own-10 en el once/);
 assert.match(driver.report,/Titularidad estimada/);
 S.market=[];
 openSmartSigning();
 assert.match(driver.report,/No veo una mejora clara/);
 S.balance=null;
 openSmartSigning();
 assert.match(driver.report,/No se ha podido confirmar tu saldo/);
});
