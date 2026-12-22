import dayjs from 'dayjs';
import { describe, expect, it } from 'vitest';
import { registrationOf } from '../item-registration';
import type { SimulatedItem } from '../simulation.schema';

const cardUuid = '7b6e3d24-7777-4c3e-9f1a-1a2b3c4d5e6f';
const startDate = dayjs('2026-11-05');

const item = (overrides: Partial<SimulatedItem>): SimulatedItem => ({
  type: 'EXPENSE',
  description: 'Laptop',
  amount: '6000.00',
  startDate: '2026-11-05',
  ...overrides,
});

describe('registrationOf', () => {
  it('registers a card purchase with its installments', () => {
    expect(
      registrationOf(
        item({
          type: 'CARD_PURCHASE',
          creditCardUuid: cardUuid,
          installmentCount: 12,
        }),
      ),
    ).toEqual({
      form: 'PURCHASE',
      draft: {
        cardUuid,
        description: 'Laptop',
        amount: '6000.00',
        purchaseDate: startDate,
        installmentCount: 12,
      },
    });
  });

  it('registers a one-time card expense as a purchase paid in full', () => {
    expect(registrationOf(item({ creditCardUuid: cardUuid }))).toMatchObject({
      form: 'PURCHASE',
      draft: { cardUuid, installmentCount: 1 },
    });
  });

  it('registers repeating items as recurrences', () => {
    expect(
      registrationOf(
        item({
          frequency: 'MONTHLY',
          endDate: '2027-02-05',
          creditCardUuid: cardUuid,
        }),
      ),
    ).toMatchObject({
      form: 'RECURRENCE',
      draft: {
        type: 'EXPENSE',
        target: 'CREDIT_CARD',
        frequency: 'MONTHLY',
        startDate,
        endDate: dayjs('2027-02-05'),
        creditCardUuid: cardUuid,
      },
    });
    expect(
      registrationOf(item({ type: 'INVESTMENT', frequency: 'MONTHLY' })),
    ).toMatchObject({
      form: 'RECURRENCE',
      draft: { type: 'INVESTMENT_CONTRIBUTION', target: 'ACCOUNT' },
    });
  });

  it('registers one-time account items as planned movements', () => {
    expect(registrationOf(item({ type: 'INCOME' }))).toEqual({
      form: 'TRANSACTION',
      draft: {
        type: 'INCOME',
        description: 'Laptop',
        amount: '6000.00',
        date: startDate,
        state: 'PLANNED',
      },
    });
    expect(registrationOf(item({ type: 'INVESTMENT' }))).toEqual({
      form: 'CONTRIBUTION',
      draft: { amount: '6000.00', date: startDate, state: 'PLANNED' },
    });
  });
});
