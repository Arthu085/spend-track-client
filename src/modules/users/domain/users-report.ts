import {
  DEFAULT_REPORT_ORIENTATION,
  type ReportFormBase,
  type ReportParamsBase,
  type ReportPeriod,
  reportParamsBase,
  reportPeriodParams,
} from '@/shared/reports/report-options';

export const USERS_REPORT_MAX_USERS = 100;

export interface UsersReportForm extends ReportFormBase {
  createdPeriod?: ReportPeriod;
  userUuids?: string[];
  includeInactive: boolean;
}

export interface UsersReportParams extends ReportParamsBase {
  createdFrom?: string;
  createdTo?: string;
  userUuids?: string[];
  includeInactive: boolean;
}

export const initialUsersReportForm: UsersReportForm = {
  includeInactive: false,
  orientation: DEFAULT_REPORT_ORIENTATION,
};

export const toUsersReportParams = ({
  createdPeriod,
  userUuids,
  includeInactive,
  ...form
}: UsersReportForm): UsersReportParams => {
  const { from, to } = reportPeriodParams(createdPeriod);

  return {
    createdFrom: from,
    createdTo: to,
    userUuids,
    includeInactive,
    ...reportParamsBase(form),
  };
};
