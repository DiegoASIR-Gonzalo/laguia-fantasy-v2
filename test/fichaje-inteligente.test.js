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
 assert.doesNotMatch(driver.report,/data-action="(?:bid|purchase|buy|offer)\b/);
 S.privateErrors=['No se pudo cargar el mercado.'];
 assert.equal(smartSigningRows().length,0);
 openSmartSigning();
 assert.match(driver.report,/No se pudo actualizar el mercado/);
 S.privateErrors=[]; S.balance=null;
 assert.equal(smartSigningRows().length,0);
});
