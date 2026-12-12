import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  addMoney,
  computePercentage,
  convertAmount,
  decimalToString,
  roundForCurrency,
  subMoney,
  sumMoney,
} from '../src/utils/money.js';

describe('Decimal-Safe Money Utilities', () => {
  it('avoids IEEE-754 floating point drift on addition and subtraction', () => {
    const sum = addMoney('0.1', '0.2');
    assert.equal(decimalToString(sum, 2), '0.30');

    const diff = subMoney('1000.00', '999.91');
    assert.equal(decimalToString(diff, 2), '0.09');

    const batch = sumMoney(['19.99', '20.01', '0.10', '0.20'], 'USD');
    assert.equal(decimalToString(batch, 2), '40.30');
  });

  it('rounds JPY to 0 decimal places and standard currencies to 2 decimal places', () => {
    assert.equal(decimalToString(roundForCurrency('15320.6', 'JPY'), 0), '15321');
    assert.equal(decimalToString(roundForCurrency('15320.4', 'JPY'), 0), '15320');
    assert.equal(decimalToString(roundForCurrency('123.455', 'INR'), 2), '123.46');
  });

  it('converts multi-currency amounts accurately', () => {
    const usdFromJpy = convertAmount('15000', '0.00653595', 'USD');
    assert.equal(decimalToString(usdFromJpy, 2), '98.04');

    const jpyFromUsd = convertAmount('100', '153.20', 'JPY');
    assert.equal(decimalToString(jpyFromUsd, 0), '15320');
  });

  it('computes utilization percentages safely including zero totals', () => {
    assert.equal(computePercentage('75', '100'), 75);
    assert.equal(computePercentage('154.83', '165'), 93.84);
    assert.equal(computePercentage('50', '0'), 0);
  });
});
