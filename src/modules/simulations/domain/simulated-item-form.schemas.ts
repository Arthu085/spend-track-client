import dayjs, { type Dayjs } from 'dayjs';
import { z } from 'zod';
import i18n from '@/core/i18n/i18n.config';
import { creditCardPurchaseFormSchema } from '@/modules/credit-cards/domain/credit-card-form.schemas';
import {
  recurrenceTargetSchema,
  requiredDateSchema,
} from '@/modules/recurrences/domain/recurrence-form.schemas';
import { recurrenceFrequencySchema } from '@/modules/recurrences/domain/recurrence.schema';
import { requiredUuidSchema } from '@/modules/transactions/domain/transaction-form.schemas';
import { DATE_ONLY_FORMAT, todayDateOnly } from '@/shared/date/date-only';
import { positiveMoneyInputSchema } from '@/shared/money/money';
import {
  type SimulatedItem,
  simulatedItemTypeSchema,
} from './simulation.schema';

export const SIMULATION_MAX_ITEMS = 10;

const required = () => i18n.t('validation.required');

export const simulatedFrequencySchema = z.enum([
  'ONE_TIME',
  ...recurrenceFrequencySchema.options,
]);

export const simulatedItemFormSchema = z.object({
  type: z.enum(simulatedItemTypeSchema.options, { error: required }),
  description: creditCardPurchaseFormSchema.shape.description,
  amount: positiveMoneyInputSchema,
  startDate: requiredDateSchema,
  installmentCount: creditCardPurchaseFormSchema.shape.installmentCount,
  target: z.enum(recurrenceTargetSchema.options, { error: required }),
  frequency: z.enum(simulatedFrequencySchema.options, { error: required }),
  endDate: requiredDateSchema.nullish(),
  creditCardUuid: requiredUuidSchema,
});

const submittedItemSchema = simulatedItemFormSchema.partial({
  installmentCount: true,
  target: true,
  frequency: true,
  creditCardUuid: true,
});

export type SimulatedItemForm = z.infer<typeof submittedItemSchema>;
export type SimulatedFrequency = z.infer<typeof simulatedFrequencySchema>;

const formatDate = (date: Dayjs) => date.format(DATE_ONLY_FORMAT);

export const newSimulatedItemForm = (
  type: SimulatedItemForm['type'],
): Partial<SimulatedItemForm> => ({
  type,
  target: 'ACCOUNT',
  frequency: 'MONTHLY',
  installmentCount: 1,
  startDate: dayjs(todayDateOnly()),
});

export const toSimulatedItemForm = (
  item: SimulatedItem,
): Partial<SimulatedItemForm> => ({
  ...newSimulatedItemForm(item.type),
  description: item.description,
  amount: item.amount,
  startDate: dayjs(item.startDate),
  endDate: item.endDate ? dayjs(item.endDate) : undefined,
  installmentCount: item.installmentCount ?? 1,
  ...(item.type === 'CARD_PURCHASE'
    ? {}
    : {
        target: item.creditCardUuid ? 'CREDIT_CARD' : 'ACCOUNT',
        frequency: item.frequency ?? 'ONE_TIME',
      }),
  creditCardUuid: item.creditCardUuid,
});

export const toSimulatedItem = (values: SimulatedItemForm): SimulatedItem => {
  const form = submittedItemSchema.parse(values);
  const shared = {
    type: form.type,
    description: form.description,
    amount: form.amount,
    startDate: formatDate(form.startDate),
  };

  if (form.type === 'CARD_PURCHASE') {
    return {
      ...shared,
      creditCardUuid: form.creditCardUuid,
      installmentCount: form.installmentCount,
    };
  }

  const frequency = form.frequency === 'ONE_TIME' ? undefined : form.frequency;

  return {
    ...shared,
    frequency,
    endDate: frequency && form.endDate ? formatDate(form.endDate) : undefined,
    creditCardUuid:
      form.type === 'EXPENSE' && form.target === 'CREDIT_CARD'
        ? form.creditCardUuid
        : undefined,
  };
};
