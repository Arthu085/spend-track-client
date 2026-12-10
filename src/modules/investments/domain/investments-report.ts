import type { RecordStatus } from '@/shared/domain/record-status.schema';
import {
  DEFAULT_REPORT_ORIENTATION,
  type ReportFormBase,
  type ReportParamsBase,
  reportParamsBase,
} from '@/shared/reports/report-options';
import type { InvestmentType } from './investment.schema';

interface InvestmentsReportFilters {
  type?: InvestmentType;
  includeInactive: boolean;
}

export interface InvestmentsReportForm
  extends ReportFormBase, InvestmentsReportFilters {}

export interface InvestmentsReportParams
  extends ReportParamsBase, InvestmentsReportFilters {}

export const investmentsReportFormOf = ({
  type,
  status,
}: {
  type?: InvestmentType;
  status?: RecordStatus;
}): InvestmentsReportForm => ({
  type,
  includeInactive: status !== 'ACTIVE',
  orientation: DEFAULT_REPORT_ORIENTATION,
});

export const toInvestmentsReportParams = ({
  type,
  includeInactive,
  ...form
}: InvestmentsReportForm): InvestmentsReportParams => ({
  type,
  includeInactive,
  ...reportParamsBase(form),
});
