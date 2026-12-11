import type { RecordStatus } from '@/shared/domain/record-status.schema';
import {
  DEFAULT_REPORT_ORIENTATION,
  type ReportFormBase,
  type ReportParamsBase,
  reportParamsBase,
} from '@/shared/reports/report-options';

interface CreditCardsReportFilters {
  includeInactive: boolean;
}

export interface CreditCardsReportForm
  extends ReportFormBase, CreditCardsReportFilters {}

export interface CreditCardsReportParams
  extends ReportParamsBase, CreditCardsReportFilters {}

export const creditCardsReportFormOf = ({
  status,
}: {
  status?: RecordStatus;
}): CreditCardsReportForm => ({
  includeInactive: status !== 'ACTIVE',
  orientation: DEFAULT_REPORT_ORIENTATION,
});

export const toCreditCardsReportParams = ({
  includeInactive,
  ...form
}: CreditCardsReportForm): CreditCardsReportParams => ({
  includeInactive,
  ...reportParamsBase(form),
});
