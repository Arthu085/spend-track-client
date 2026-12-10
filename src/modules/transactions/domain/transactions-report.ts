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
import type { TransactionFilters } from './transaction-form.schemas';
import type { TransactionState, TransactionType } from './transaction.schema';

interface TransactionsReportFilters {
  type?: TransactionType;
  state?: TransactionState;
  accountUuid?: string;
  categoryUuid?: string;
}

export interface TransactionsReportForm
  extends ReportFormBase, TransactionsReportFilters {
  period?: ReportPeriod;
}

export interface TransactionsReportParams
  extends ReportParamsBase, TransactionsReportFilters {
  from?: string;
  to?: string;
}

export const transactionsReportFormOf = (
  month: MonthRef,
  { type, state, accountUuid, categoryUuid }: TransactionFilters,
): TransactionsReportForm => ({
  period: toReportPeriod(monthDateRange(month)),
  type,
  state,
  accountUuid,
  categoryUuid,
  orientation: DEFAULT_REPORT_ORIENTATION,
});

export const toTransactionsReportParams = ({
  period,
  type,
  state,
  accountUuid,
  categoryUuid,
  ...form
}: TransactionsReportForm): TransactionsReportParams => ({
  ...reportPeriodParams(period),
  type,
  state,
  accountUuid,
  categoryUuid,
  ...reportParamsBase(form),
});
