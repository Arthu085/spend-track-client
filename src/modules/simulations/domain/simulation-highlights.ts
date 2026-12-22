import { isNegativeMoney, moneyToCents } from '@/shared/money/money';
import type { MonthFigures, SimulatedMonth } from './simulation.schema';

const lowestBy = (
  months: readonly SimulatedMonth[],
  figure: keyof MonthFigures,
): SimulatedMonth =>
  months.reduce((lowest, month) =>
    moneyToCents(month.simulated[figure]) <
    moneyToCents(lowest.simulated[figure])
      ? month
      : lowest,
  );

export interface SimulationHighlights {
  tightest: SimulatedMonth;
  lowestBalance: SimulatedMonth;
  negativeResults: SimulatedMonth[];
  firstNegativeBalance?: SimulatedMonth;
}

export const simulationHighlights = (
  months: readonly SimulatedMonth[],
): SimulationHighlights => {
  const [current, ...upcoming] = months;
  const fullMonths = upcoming.length > 0 ? upcoming : [current];

  return {
    tightest: lowestBy(fullMonths, 'result'),
    lowestBalance: lowestBy(months, 'closing'),
    negativeResults: fullMonths.filter(({ simulated }) =>
      isNegativeMoney(simulated.result),
    ),
    firstNegativeBalance: months.find(({ simulated }) =>
      isNegativeMoney(simulated.closing),
    ),
  };
};
