import { type MonthRef, monthDateRange } from '@/shared/date/month-ref';
import {
  DEFAULT_REPORT_ORIENTATION,
  type ReportFormBase,
  type ReportParamsBase,
  type ReportPeriod,
  reportParamsBase,
  reportPeriodParams,
  toReportPeriod,
} from '@/shared/reports/report-options';
import type { CreditCardPurchaseFilters } from './credit-card-form.schemas';

interface CreditCardPurchasesReportFilters {
  cardUuid?: string;
  categoryUuid?: string;
}

export interface CreditCardPurchasesReportForm
  extends ReportFormBase, CreditCardPurchasesReportFilters {
  period?: ReportPeriod;
}

export interface CreditCardPurchasesReportParams
  extends ReportParamsBase, CreditCardPurchasesReportFilters {
  from?: string;
  to?: string;
}

export const creditCardPurchasesReportFormOf = (
  month: MonthRef,
  { cardUuid, categoryUuid }: CreditCardPurchaseFilters,
): CreditCardPurchasesReportForm => ({
  period: toReportPeriod(monthDateRange(month)),
  cardUuid,
  categoryUuid,
  orientation: DEFAULT_REPORT_ORIENTATION,
});

export const toCreditCardPurchasesReportParams = ({
  period,
  cardUuid,
  categoryUuid,
  ...form
}: CreditCardPurchasesReportForm): CreditCardPurchasesReportParams => ({
  ...reportPeriodParams(period),
  cardUuid,
  categoryUuid,
  ...reportParamsBase(form),
});
