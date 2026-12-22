import { z } from 'zod';
import type { RecurrenceFrequency } from '@/modules/recurrences/domain/recurrence.schema';
import { moneySchema } from '@/shared/money/money';

export const simulatedItemTypeSchema = z.enum([
  'CARD_PURCHASE',
  'EXPENSE',
  'INVESTMENT',
  'INCOME',
]);

export const monthFiguresSchema = z.object({
  opening: moneySchema,
  income: moneySchema,
  expenses: moneySchema,
  creditCards: moneySchema,
  investments: moneySchema,
  transfers: moneySchema,
  result: moneySchema,
  closing: moneySchema,
});

export const simulatedEntrySchema = z.object({
  type: simulatedItemTypeSchema,
  description: z.string(),
  amount: moneySchema,
  occurrences: z.number().int().positive(),
  installment: z
    .object({
      number: z.number().int().positive(),
      count: z.number().int().positive(),
    })
    .nullable(),
});

export const simulatedMonthSchema = z.object({
  month: z.iso.date(),
  baseline: monthFiguresSchema,
  simulated: monthFiguresSchema,
  entries: z.array(simulatedEntrySchema),
});

export const simulationSchema = z.object({
  today: z.iso.date(),
  months: z.array(simulatedMonthSchema).min(1),
  remainingInstallments: z.array(
    z.object({
      description: z.string(),
      installments: z.number().int().positive(),
      amount: moneySchema,
    }),
  ),
});

export type SimulatedItemType = z.infer<typeof simulatedItemTypeSchema>;
export type MonthFigures = z.infer<typeof monthFiguresSchema>;
export type SimulatedEntry = z.infer<typeof simulatedEntrySchema>;
export type SimulatedMonth = z.infer<typeof simulatedMonthSchema>;
export type Simulation = z.infer<typeof simulationSchema>;

export interface SimulatedItem {
  type: SimulatedItemType;
  description: string;
  amount: string;
  startDate: string;
  endDate?: string;
  frequency?: RecurrenceFrequency;
  creditCardUuid?: string;
  installmentCount?: number;
}
