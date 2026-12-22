import { describe, expect, it } from 'vitest';
import {
  buildMonthFigures,
  buildSimulatedMonth,
} from '@/test/simulation-fixture';
import { simulationHighlights } from '../simulation-highlights';

const month = (date: string, result: string, closing: string) =>
  buildSimulatedMonth(date, {
    simulated: buildMonthFigures({ result, closing }),
  });

describe('simulationHighlights', () => {
  it('ranks full months by what is left and every month by its balance', () => {
    const october = month('2026-10-01', '-900.00', '100.00');
    const november = month('2026-11-01', '-50.00', '50.00');
    const december = month('2026-12-01', '-200.00', '-150.00');
    const january = month('2027-01-01', '20.00', '-130.00');

    expect(
      simulationHighlights([october, november, december, january]),
    ).toEqual({
      tightest: december,
      lowestBalance: december,
      negativeResults: [november, december],
      firstNegativeBalance: december,
    });
  });

  it('reports no negative month when every month closes above zero', () => {
    const highlights = simulationHighlights([
      month('2026-10-01', '10.00', '10.00'),
      month('2026-11-01', '0.00', '10.00'),
    ]);

    expect(highlights.negativeResults).toEqual([]);
    expect(highlights.firstNegativeBalance).toBeUndefined();
  });
});
