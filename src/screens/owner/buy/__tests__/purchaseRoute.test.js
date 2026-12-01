const Module = require('module');
const path = require('path');
const babel = require('@babel/core');
// Load one app module with every import stubbed (RN / API / UI), so its pure routing logic runs in Node.
function loadPure(file) {
  const code = babel.transformFileSync(file, { presets: ['babel-preset-expo'], plugins: ['@babel/plugin-transform-modules-commonjs'], babelrc: false, configFile: false }).code;
  const m = new Module(file);
  m.filename = file;
  m.paths = Module._nodeModulePaths(path.dirname(file));
  const stub = new Proxy(function () {}, { get: (t, k) => (k === '__esModule' ? true : k === 'default' ? stub : stub), apply: () => stub });
  m.require = () => stub;
  m._compile(code, file);
  return m.exports;
}
const test = require('node:test');
const assert = require('node:assert');
const { purchaseRoute } = loadPure(path.join(__dirname, '..', 'purchaseKit.js'));

// Scenario N: every status lands on a page that fits it; unknown → safe read-only details, never Assign Pickup.
test('known statuses route to their stage', () => {
  assert.equal(purchaseRoute('SELL_CONFIRMED', { fulfilment: 'PICKUP' }), 'BuyAssignPickup');
  assert.equal(purchaseRoute('SELL_CONFIRMED', { fulfilment: 'SHOP_VISIT' }), 'BuyScheduleVisit');
  assert.equal(purchaseRoute('PICKED_UP', { fulfilment: 'PICKUP' }), 'BuyHandover');
  assert.equal(purchaseRoute('COMPLETED'), 'BuyPurchaseDone');
  assert.equal(purchaseRoute('CANCELLED'), 'BuyOrderDetail');
  assert.equal(purchaseRoute('PRICE_REVISION_PENDING'), 'BuyCustomerDecision');
  assert.equal(purchaseRoute('PAYMENT_PENDING'), 'BuyPayment');
});
test('unknown / empty / garbage statuses never open Assign Pickup', () => {
  for (const s of ['SOMETHING_NEW', '', null, undefined, 'AWAITING_QUOTATION', 42]) {
    assert.notEqual(purchaseRoute(s, { fulfilment: 'PICKUP' }), 'BuyAssignPickup', String(s));
  }
  assert.equal(purchaseRoute('SOMETHING_NEW'), 'BuyOrderDetail');
});
