import dayjs from 'dayjs';
import { describe, expect, it } from 'vitest';
import {
  type SimulatedItemForm,
  toSimulatedItem,
  toSimulatedItemForm,
} from '../simulated-item-form.schemas';
import type { SimulatedItem } from '../simulation.schema';

const cardUuid = '7b6e3d24-7777-4c3e-9f1a-1a2b3c4d5e6f';

const form = (overrides: Partial<SimulatedItemForm>): SimulatedItemForm => ({
  type: 'EXPENSE',
  description: 'Gym',
  amount: '120.00',
  startDate: dayjs('2026-11-05'),
  target: 'ACCOUNT',
  frequency: 'MONTHLY',
  installmentCount: 1,
  ...overrides,
});

describe('toSimulatedItem', () => {
  it('sends only the installment fields of a card purchase', () => {
    expect(
      toSimulatedItem(
        form({
          type: 'CARD_PURCHASE',
          creditCardUuid: cardUuid,
          installmentCount: 12,
          endDate: dayjs('2027-01-05'),
        }),
      ),
    ).toEqual({
      type: 'CARD_PURCHASE',
      description: 'Gym',
      amount: '120.00',
      startDate: '2026-11-05',
      creditCardUuid: cardUuid,
      installmentCount: 12,
    });
  });

  it('omits the frequency and end date of a one-time item', () => {
    const item = toSimulatedItem(
      form({ frequency: 'ONE_TIME', endDate: dayjs('2027-01-05') }),
    );

    expect(item.frequency).toBeUndefined();
    expect(item.endDate).toBeUndefined();
  });

  it('keeps the card only for an expense charged to a card', () => {
    const chosenCard = { creditCardUuid: cardUuid } as const;

    expect(
      toSimulatedItem(form({ ...chosenCard, target: 'CREDIT_CARD' }))
        .creditCardUuid,
    ).toBe(cardUuid);
    expect(toSimulatedItem(form(chosenCard)).creditCardUuid).toBeUndefined();
    expect(
      toSimulatedItem(
        form({ ...chosenCard, type: 'INCOME', target: 'CREDIT_CARD' }),
      ).creditCardUuid,
    ).toBeUndefined();
  });
});

describe('toSimulatedItemForm', () => {
  it.each<SimulatedItem>([
    {
      type: 'CARD_PURCHASE',
      description: 'Laptop',
      amount: '6000.00',
      startDate: '2026-11-05',
      creditCardUuid: cardUuid,
      installmentCount: 12,
    },
    {
      type: 'EXPENSE',
      description: 'Streaming',
      amount: '55.90',
      startDate: '2026-11-05',
      endDate: '2027-02-05',
      frequency: 'MONTHLY',
      creditCardUuid: cardUuid,
    },
    {
      type: 'INVESTMENT',
      description: 'Reserve',
      amount: '300.00',
      startDate: '2026-11-05',
    },
  ])('restores $description for editing', (item) => {
    expect(
      toSimulatedItem(toSimulatedItemForm(item) as SimulatedItemForm),
    ).toEqual(item);
  });
});
