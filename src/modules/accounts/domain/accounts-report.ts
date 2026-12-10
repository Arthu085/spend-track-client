import type { RecordStatus } from '@/shared/domain/record-status.schema';
import {
  DEFAULT_REPORT_ORIENTATION,
  type ReportFormBase,
  type ReportParamsBase,
  reportParamsBase,
} from '@/shared/reports/report-options';
import type { AccountType } from './account.schema';

interface AccountsReportFilters {
  type?: AccountType;
  includeInactive: boolean;
}

export interface AccountsReportForm
  extends ReportFormBase, AccountsReportFilters {}

export interface AccountsReportParams
  extends ReportParamsBase, AccountsReportFilters {}

export const accountsReportFormOf = ({
  status,
}: {
  status?: RecordStatus;
}): AccountsReportForm => ({
  includeInactive: status !== 'ACTIVE',
  orientation: DEFAULT_REPORT_ORIENTATION,
});

export const toAccountsReportParams = ({
  type,
  includeInactive,
  ...form
}: AccountsReportForm): AccountsReportParams => ({
  type,
  includeInactive,
  ...reportParamsBase(form),
});
