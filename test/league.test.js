import assert from 'node:assert/strict';
import {test} from 'node:test';
import {handleApi, seal} from '../server/api.js';

const origin = 'https://laguia.test';
const competition = '/api/v1/competition/1';
const env = {SESSION_SECRET: 'test-only-secret'};
const league = 'L1';
const own = 'T1';
const rival = 'T2';
const market = competition + '/league/' + league + '/market';
const standings = competition + '/leagues/' + league + '/standing';
const squad = competition + '/leagues/' + league + '/teams/' + rival;
const ownSquad = competition + '/leagues/' + league + '/teams/' + own;
const balance = competition + '/teams/' + own + '/money';
const leagueList = competition + '/leagues';
const slot = {playerTeamId: 'slot-2', playerMaster: {id: '42'}, buyoutClause: 4200000};
const listing = {id: 'entry-7', discr: 'marketPlayerLeague', salePrice: '1200000', playerMaster: {id: '91', marketValue: '1100000'}};

async function fixture(overrides = {}) {
  const expires = Date.now() + 3600000;
  const token = await seal({access: 'test', expires, until: expires}, env);
  const requests = [];
  const replies = {
    ['GET ' + leagueList]: [{id: league, type: 'private', team: {id: own}}],
    ['GET ' + standings]: [{teamId: own}, {team: {id: rival}}],
    ['GET ' + squad]: {squad: [slot]},
    ['GET ' + balance]: {teamMoney: 8000000},
    ['GET ' + market]: [listing],
    ...overrides,
  };
  const fetcher = (url, options) => {
    const path = new URL(url).pathname;
    const key = options.method + ' ' + path;
    requests.push({key, body: options.body && JSON.parse(options.body)});
    assert.equal(options.headers.authorization, 'Bearer test');
    assert.ok(Object.hasOwn(replies, key), key);
    const response = replies[key];
    return response instanceof Response ? response.clone() : Response.json(response);
  };
  const call = async (body, {requestOrigin = origin, signed = true, url = '/api/league'} = {}) => {
    const headers = {origin: requestOrigin};
    if (signed) headers.cookie = '__Secure-lg_s0=' + token;
    const options = body ? {method: 'POST', body: JSON.stringify(body), headers} : {headers};
    const response = await handleApi(new Request(origin + url, options), env, fetcher);
    return [response.status, await response.json()];
  };
  return {requests, call};
}

const bid = {action: 'bid', leagueId: league, playerId: '91', listingId: listing.id, amount: 1500000};
const clause = {action: 'clause', leagueId: league, playerId: '42', sellerId: rival, slotId: 'slot-2', amount: 4200000};
const ownSlot = {
  playerTeamId: 'slot-1', playerMaster: {id: '14', marketValue: 1000000}, buyoutClause: 2000000,
};
const sale = {action: 'list-player', leagueId: league, playerId: '14', slotId: 'slot-1', amount: 1050000};
const raise = {...sale, action: 'raise-clause', previousClause: 2000000, amount: 100000};

test('listing verifies ownership and the current market price before posting the squad slot', async () => {
  const path = 'POST ' + market + '/sell';
  const {requests, call} = await fixture({
    ['GET ' + ownSquad]: {players: [ownSlot]},
    [path]: {ok: true},
  });
  assert.equal((await call({...sale, playerId: '42', slotId: 'slot-2'}))[0], 409);
  assert.equal((await call({...sale, amount: 999999}))[0], 409);
  assert.equal(requests.some(request => request.key === path), false);
  assert.deepEqual(await call(sale), [200, {ok: true}]);
  assert.deepEqual(requests.at(-1), {key: path, body: {playerId: 'slot-1', salePrice: 1050000}});

  const alreadyListed = await fixture({
    ['GET ' + ownSquad]: {players: [ownSlot]},
    ['GET ' + market]: [{sellerTeam: {id: own}, playerTeam: ownSlot}],
  });
  assert.equal((await alreadyListed.call(sale))[0], 409);
  assert.equal(alreadyListed.requests.some(request => request.key === path), false);
});

test('raising a clause rechecks the old clause and sends twice the confirmed cost', async () => {
  const path = 'PUT ' + competition + '/league/' + league + '/buyout/player';
  const {requests, call} = await fixture({
    ['GET ' + ownSquad]: {players: [{playerTeam: ownSlot}]},
    [path]: {ok: true},
  });
  assert.equal((await call({...raise, previousClause: 1900000}))[0], 409);
  assert.equal((await call({...raise, amount: 8000001}))[0], 409);
  assert.equal(requests.some(request => request.key === path), false);
  assert.deepEqual(await call(raise), [200, {ok: true}]);
  assert.deepEqual(requests.at(-1), {key: path, body: {playerId: 'slot-1', factor: 2, valueToIncrease: 200000}});
});

test('a confirmed bid uses the market listing ID and a validated amount', async () => {
  const route = 'POST ' + market + '/entry-7/bid';
  const {requests, call} = await fixture({[route]: {ok: true}});
  assert.deepEqual(await call(bid), [200, {ok: true}]);
  assert.deepEqual(requests.at(-1), {key: route, body: {money: 1500000}});
});

test('only a current bid can be updated and other members receive offers', async () => {
  const route = 'PUT ' + market + '/entry-7/bid/bid-5';
  const onSale = {...listing, id: 'entry-8', discr: 'marketPlayerTeam', sellerTeam: {id: rival}};
  const offer = 'POST ' + market + '/entry-8/offer';
  const {requests, call} = await fixture({
    ['GET ' + market]: [{...listing, bid: {id: 'bid-5', money: 1600000}}, onSale],
    [route]: {ok: true},
    [offer]: {ok: true},
  });
  assert.equal((await call(bid))[0], 409);
  assert.equal((await call({...bid, previousBidId: 'bid-5', amount: 1}))[0], 409);
  assert.equal((await call({...bid, previousBidId: 'bid-5'}))[0], 200);
  assert.deepEqual(requests.at(-1), {key: route, body: {money: 1500000}});
  assert.equal((await call({...bid, action: 'offer', listingId: onSale.id}))[0], 200);
  assert.deepEqual(requests.at(-1), {key: offer, body: {money: 1500000}});
});

test('clausulazo rechecks ownership, cash, protection and agreed release price', async () => {
  const route = 'POST ' + competition + '/league/' + league + '/buyout/slot-2/pay';
  const {requests, call} = await fixture({[route]: {ok: true}});
  assert.equal((await call({...clause, amount: 4300000}))[0], 409);
  assert.equal((await call({...clause, sellerId: own}))[0], 400);
  assert.equal((await call({...clause, playerId: '43'}))[0], 409);
  assert.equal(requests.filter(r => r.key.startsWith('POST')).length, 0);
  assert.equal((await call(clause))[0], 200);
  assert.deepEqual(requests.at(-1), {key: route, body: {buyoutClauseToPay: 4200000}});

  for (const override of [
    {['GET ' + squad]: [{...slot, isShielded: true}]},
    {['GET ' + squad]: [{...slot, buyoutClauseLockedEndTime: '2099-12-31T12:00:00Z'}]},
    {['GET ' + balance]: {teamMoney: 10}},
  ]) {
    const blocked = await fixture(override);
    assert.equal((await blocked.call(clause))[0], 409);
    assert.equal(blocked.requests.some(r => r.key.startsWith('POST')), false);
  }
});

test('clausulazo checks the price and protections on a nested roster slot', async () => {
  const route = 'POST ' + competition + '/league/' + league + '/buyout/slot-2/pay';
  const open = await fixture({['GET ' + squad]: [{playerTeam: slot}], [route]: {ok: true}});
  assert.equal((await open.call(clause))[0], 200);
  assert.deepEqual(open.requests.at(-1), {key: route, body: {buyoutClauseToPay: 4200000}});

  const protectedSlot = {...slot, isShielded: true};
  const locked = await fixture({['GET ' + squad]: [{playerTeam: protectedSlot}]});
  assert.equal((await locked.call(clause))[0], 409);
  assert.equal(locked.requests.some(r => r.key.startsWith('POST')), false);
});

test('club actions require same origin, an authenticated session, and league membership', async () => {
  const {requests, call} = await fixture();
  assert.equal((await call(bid, {requestOrigin: 'https://other.test'}))[0], 403);
  assert.equal((await call(bid, {signed: false}))[0], 401);
  assert.equal((await call({...bid, listingId: '../other'}))[0], 400);
  assert.equal((await call({...bid, leagueId: 'other'}))[0], 403);
  assert.equal((await call({...bid, action: 'shield'}))[0], 400);
  assert.equal(requests.every(r => r.key === 'GET ' + leagueList), true);
});

test('reward availability is read for the signed-in team', async () => {
  const check = 'GET ' + competition + '/league/' + league + '/team/' + own + '/check-daily-reward';
  const catalogue = 'GET ' + competition + '/daily-reward';
  const overrides = {
    [catalogue]: [{leagueType: 'private', dailyLimit: 2, money: 150000}],
    [check]: {teamId: own, dailyRewardsRedeemed: 1},
  };
  const {call} = await fixture(overrides);
  const url = '/api/league?id=' + league;
  assert.deepEqual(await call(null, {url}), [200, {
    teamId: own, reward: {available: true, amount: 150000, claimed: 1, remaining: 1},
  }]);
  const limit = await fixture({...overrides, [check]: Response.json({errorCode: '050.01.04'}, {status: 400})});
  assert.equal((await limit.call(null, {url}))[1].reward.available, false);
});

test('daily reward claim posts the signed-in team and the rewarded-ad flag', async () => {
  const route = 'POST ' + competition + '/league/' + league + '/team/daily-reward';
  const {requests, call} = await fixture({
    [route]: {ok: true},
    ['GET ' + competition + '/daily-reward']: [{leagueType: 'private', dailyLimit: 2, money: 100000}],
    ['GET ' + competition + '/league/' + league + '/team/' + own + '/check-daily-reward']: {teamId: own, dailyRewardsRedeemed: 1},
  });
  assert.deepEqual(await call({action: 'reward', leagueId: league}), [200, {
    ok: true, reward: {available: true, remaining: 1, claimed: 1, amount: 100000},
  }]);
  assert.deepEqual(requests.find(r => r.key === route), {
    key: route, body: {rewardedAdType: 'dailyreward', rewardedAd: 1, teamId: own},
  });
});

test('reward catalogue accepts a flat response and type variants', async () => {
  const check = competition + '/league/' + league + '/team/' + own + '/check-daily-reward';
  const catalogue = competition + '/daily-reward';
  const url = '/api/league?id=' + league;
  const flat = await fixture({['GET ' + catalogue]: {dailyLimit: 1, money: 200000}, ['GET ' + check]: {dailyRewardsRedeemed: 0}});
  assert.deepEqual((await flat.call(null, {url}))[1].reward, {
    available: true, remaining: 1, claimed: 0, amount: 200000,
  });
  const typed = await fixture({['GET ' + catalogue]: {type: 'private', dailyLimit: 2, money: 100000}, ['GET ' + check]: {dailyRewardsRedeemed: 0}});
  assert.deepEqual((await typed.call(null, {url}))[1].reward, {
    available: true, remaining: 2, claimed: 0, amount: 100000,
  });
});

test('reward catalogue never mixes plans from another league type', async () => {
  const check = competition + '/league/' + league + '/team/' + own + '/check-daily-reward';
  const catalogue = competition + '/daily-reward';
  const url = '/api/league?id=' + league;
  const mixed = await fixture({
    ['GET ' + catalogue]: [
      {leagueType: 'premium', dailyLimit: 1, money: 500000},
      {leagueType: 'private', dailyLimit: 2, money: 100000},
    ],
    ['GET ' + check]: {dailyRewardsRedeemed: 1},
  });
  assert.deepEqual((await mixed.call(null, {url}))[1].reward, {
    available: true, remaining: 1, claimed: 1, amount: 100000,
  });

  // Sin plan del tipo correcto no se usa otro: se desconoce el importe y no se da el día por agotado.
  const foreign = await fixture({
    ['GET ' + catalogue]: [{leagueType: 'premium', dailyLimit: 1, money: 500000}],
    ['GET ' + check]: {dailyRewardsRedeemed: 1},
  });
  assert.deepEqual((await foreign.call(null, {url}))[1].reward, {
    available: true, remaining: null, claimed: 1, amount: null,
  });
});

test('daily reward claim stops when LALIGA says it is already collected', async () => {
  const route = 'POST ' + competition + '/league/' + league + '/team/daily-reward';
  const limited = await fixture({[route]: Response.json({errorCode: '050.01.04'}, {status: 400})});
  const [status, body] = await limited.call({action: 'reward', leagueId: league});
  assert.equal(status, 409);
  assert.match(body.error, /reclamado todas las recompensas/i);
});

test('daily reward claim requires origin, session and membership', async () => {
  const route = 'POST ' + competition + '/league/' + league + '/team/daily-reward';
  const {requests, call} = await fixture({[route]: {ok: true}});
  assert.equal((await call({action: 'reward', leagueId: league}, {requestOrigin: 'https://other.test'}))[0], 403);
  assert.equal((await call({action: 'reward', leagueId: league}, {signed: false}))[0], 401);
  assert.equal((await call({action: 'reward', leagueId: 'other'}))[0], 403);
  assert.equal(requests.some(r => r.key === route), false);
});

test('shielding an own player rechecks ownership, clause and current protection', async () => {
  const path = 'PUT ' + competition + '/league/' + league + '/shield/player';
  const shield = {action: 'shield', leagueId: league, playerId: '14', slotId: 'slot-1'};
  const {requests, call} = await fixture({
    ['GET ' + ownSquad]: {players: [{playerTeam: ownSlot}]},
    [path]: {ok: true},
  });
  assert.equal((await call({...shield, playerId: '42', slotId: 'slot-2'}))[0], 409);
  assert.equal(requests.some(request => request.key === path), false);
  assert.deepEqual(await call(shield), [200, {ok: true}]);
  assert.deepEqual(requests.at(-1), {
    key: path, body: {playerId: 'slot-1', rewardedAdType: 'Blindaje', rewardedAd: 1},
  });

  for (const blockedSlot of [
    {...ownSlot, isShielded: true},
    {...ownSlot, buyoutClauseLockedEndTime: '2099-12-31T12:00:00Z'},
    {...ownSlot, buyoutClause: 0},
  ]) {
    const blocked = await fixture({['GET ' + ownSquad]: {players: [{playerTeam: blockedSlot}]}});
    assert.equal((await blocked.call(shield))[0], 409);
    assert.equal(blocked.requests.some(request => request.key === path), false);
  }
});

test('unlisting and answering offers verify the listing is yours', async () => {
  const ownListing = {
    id: 'entry-9', discr: 'marketPlayerTeam', salePrice: '1050000',
    sellerTeam: {id: own}, playerMaster: {id: '14', marketValue: '1000000'},
    offers: [{id: 'offer-1', money: 1100000}],
  };
  const del = 'DELETE ' + market + '/entry-9/delete';
  const accept = 'POST ' + market + '/entry-9/offer/offer-1/accept';
  const reject = 'POST ' + market + '/entry-9/offer/offer-1/reject';
  const {requests, call} = await fixture({
    ['GET ' + market]: [ownListing], [del]: {ok: true}, [accept]: {ok: true}, [reject]: {ok: true},
  });
  // Anuncio inexistente o de otro: no se toca nada.
  assert.equal((await call({action: 'unlist-player', leagueId: league, listingId: 'nope'}))[0], 409);
  assert.equal((await call({action: 'accept-offer', leagueId: league, listingId: 'entry-9', offerId: 'otra', amount: 1100000}))[0], 409);
  assert.equal((await call({action: 'accept-offer', leagueId: league, listingId: 'entry-9', offerId: 'offer-1', amount: 900000}))[0], 409);
  assert.equal(requests.some(r => r.key === del || r.key === accept), false);

  assert.deepEqual(await call({action: 'reject-offer', leagueId: league, listingId: 'entry-9', offerId: 'offer-1'}), [200, {ok: true}]);
  assert.deepEqual(requests.at(-1), {key: reject, body: undefined});
  assert.deepEqual(await call({action: 'accept-offer', leagueId: league, listingId: 'entry-9', offerId: 'offer-1', amount: 1100000}), [200, {ok: true}]);
  assert.deepEqual(requests.at(-1), {key: accept, body: {offerMoney: 1100000}});
  assert.deepEqual(await call({action: 'unlist-player', leagueId: league, playerId: '14', listingId: 'entry-9'}), [200, {ok: true}]);
  assert.deepEqual(requests.at(-1), {key: del, body: undefined});

  const rival = await fixture({['GET ' + market]: [{...ownListing, sellerTeam: {id: 'T2'}}]});
  assert.equal((await rival.call({action: 'unlist-player', leagueId: league, listingId: 'entry-9'}))[0], 409);
  assert.equal(rival.requests.some(r => r.key === del), false);
});

test('cancelling your own bid or offer checks it is still yours', async () => {
  const leagueListing = {...listing, bid: {id: 'bid-1', money: 1500000}};
  const teamListing = {
    id: 'entry-8', discr: 'marketPlayerTeam', salePrice: '2000000',
    sellerTeam: {id: 'T2'}, playerMaster: {id: '55'}, offer: {id: 'offer-2', money: 2100000},
  };
  const cancelBid = 'DELETE ' + market + '/entry-7/bid/bid-1/cancel';
  const cancelOffer = 'DELETE ' + market + '/entry-8/offer/offer-2/cancel';
  const {requests, call} = await fixture({
    ['GET ' + market]: [leagueListing, teamListing], [cancelBid]: {ok: true}, [cancelOffer]: {ok: true},
  });
  assert.equal((await call({action: 'cancel-bid', leagueId: league, listingId: 'entry-7', bidId: 'otra'}))[0], 409);
  assert.equal((await call({action: 'cancel-offer', leagueId: league, listingId: 'entry-8', offerId: 'otra'}))[0], 409);
  assert.equal(requests.some(r => r.key === cancelBid || r.key === cancelOffer), false);
  assert.deepEqual(await call({action: 'cancel-bid', leagueId: league, listingId: 'entry-7', bidId: 'bid-1'}), [200, {ok: true}]);
  assert.deepEqual(requests.at(-1), {key: cancelBid, body: undefined});
  assert.deepEqual(await call({action: 'cancel-offer', leagueId: league, listingId: 'entry-8', offerId: 'offer-2'}), [200, {ok: true}]);
  assert.deepEqual(requests.at(-1), {key: cancelOffer, body: undefined});
});

test('new read endpoints are whitelisted and unknown ones still rejected', async () => {
  const reads = [
    '/v4/user/me',
    competition.replace('/api', '') + '/league/' + league + '/playerTeam/slot-1/offer',
    competition.replace('/api', '') + '/league/' + league + '/market/history',
    competition.replace('/api', '') + '/league/' + league + '/player-team/slot-1/check-shield',
    competition.replace('/api', '') + '/leagues/' + league + '/standing/16',
    competition.replace('/api', '') + '/leagues/' + league + '/teams',
    competition.replace('/api', '') + '/leagues/' + league + '/activity/2',
    competition.replace('/api', '') + '/player/42/league/' + league,
    competition.replace('/api', '') + '/teams/' + own + '/lineup/week/16',
  ];
  const overrides = {};
  for (const path of reads) overrides['GET /api' + path] = [{ok: path}];
  const {requests, call} = await fixture(overrides);
  for (const path of reads) {
    const [status, body] = await call(null, {url: '/api/data?path=' + encodeURIComponent(path)});
    assert.equal(status, 200, path);
    assert.deepEqual(body, [{ok: path}]);
  }
  assert.equal(requests.length, reads.length);
  const [status] = await call(null, {
    url: '/api/data?path=' + encodeURIComponent('/v1/competition/1/league/' + league + '/market/entry-7/bid'),
  });
  assert.equal(status, 400);
});

test('direct offer verifies rival ownership and balance before posting the slot', async () => {
  const path = 'POST ' + market + '/direct-offer';
  const offer = {action: 'direct-offer', leagueId: league, playerId: '42', sellerId: rival, slotId: 'slot-2', amount: 3000000};
  const {requests, call} = await fixture({[path]: {ok: true}});
  assert.equal((await call({...offer, slotId: 'slot-9'}))[0], 409);
  assert.equal((await call({...offer, amount: 9000000}))[0], 409);
  assert.equal((await call({...offer, sellerId: own}))[0], 400);
  assert.equal(requests.some(request => request.key === path), false);
  assert.deepEqual(await call(offer), [200, {ok: true}]);
  assert.deepEqual(requests.at(-1), {key: path, body: {playerId: 'slot-2', money: 3000000}});
});
