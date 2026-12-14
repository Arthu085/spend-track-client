import { describe, expect, it } from 'vitest';
import { buildInvestment } from '@/modules/investments/presentation/__tests__/investment-fixture';
import {
  buildContributionRecurrence,
  buildRecurrence,
} from '@/test/recurrence-fixture';
import { recurringContributionAmount } from '../recurrence.schema';

const trip = buildInvestment();
const reserve = buildInvestment({
  uuid: '9c3d4e5f-9999-4c3e-9f1a-1a2b3c4d5e6f',
  name: 'Reserva',
});

describe('recurringContributionAmount', () => {
  it('takes the active contribution of the investment with the nearest next occurrence', () => {
    const recurrences = [
      buildContributionRecurrence(trip, {
        amount: '100.00',
        nextOccurrenceDate: null,
      }),
      buildContributionRecurrence(trip, {
        amount: '400.00',
        nextOccurrenceDate: '2026-12-05',
      }),
      buildContributionRecurrence(reserve, {
        amount: '900.00',
        nextOccurrenceDate: '2026-11-01',
      }),
      buildContributionRecurrence(trip, {
        amount: '200.00',
        state: 'PAUSED',
        nextOccurrenceDate: '2026-11-02',
      }),
      buildContributionRecurrence(trip, {
        amount: '300.00',
        nextOccurrenceDate: '2026-11-05',
      }),
    ];

    expect(recurringContributionAmount(recurrences, trip.uuid)).toBe('300.00');
  });

  it('falls back to a recurrence without a next occurrence', () => {
    expect(
      recurringContributionAmount(
        [
          buildContributionRecurrence(trip, {
            amount: '100.00',
            nextOccurrenceDate: null,
          }),
        ],
        trip.uuid,
      ),
    ).toBe('100.00');
  });

  it('ignores recurrences without a recorded amount and other types', () => {
    const recurrences = [
      buildContributionRecurrence(trip, { amount: '0.00' }),
      buildRecurrence({ amount: '55.90' }),
    ];

    expect(recurringContributionAmount(recurrences, trip.uuid)).toBeUndefined();
  });
});
