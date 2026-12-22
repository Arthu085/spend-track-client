import type {
  MonthFigures,
  SimulatedMonth,
  Simulation,
} from '@/modules/simulations/domain/simulation.schema';

export const buildMonthFigures = (
  overrides: Partial<MonthFigures> = {},
): MonthFigures => ({
  opening: '1000.00',
  income: '5000.00',
  expenses: '3000.00',
  creditCards: '500.00',
  investments: '0.00',
  transfers: '0.00',
  result: '1500.00',
  closing: '2500.00',
  ...overrides,
});

export const buildSimulatedMonth = (
  month: string,
  overrides: Partial<SimulatedMonth> = {},
): SimulatedMonth => ({
  month,
  baseline: buildMonthFigures(),
  simulated: buildMonthFigures(),
  entries: [],
  ...overrides,
});

export const buildSimulation = (
  overrides: Partial<Simulation> = {},
): Simulation => ({
  today: '2026-10-29',
  months: ['2026-10-01', '2026-11-01', '2026-12-01'].map((month) =>
    buildSimulatedMonth(month),
  ),
  remainingInstallments: [],
  ...overrides,
});
