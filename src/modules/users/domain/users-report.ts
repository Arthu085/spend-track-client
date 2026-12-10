import type { Dayjs } from 'dayjs';
import { DATE_ONLY_FORMAT } from '@/shared/date/date-only';

export const USERS_REPORT_MAX_USERS = 100;

export const REPORT_ORIENTATIONS = ['PORTRAIT', 'LANDSCAPE'] as const;

export type ReportOrientation = (typeof REPORT_ORIENTATIONS)[number];

export interface UsersReportForm {
  createdPeriod?: [Dayjs, Dayjs] | null;
  userUuids?: string[];
  includeInactive: boolean;
  orientation: ReportOrientation;
}

export interface UsersReportParams {
  createdFrom?: string;
  createdTo?: string;
  userUuids?: string[];
  includeInactive: boolean;
  orientation: ReportOrientation;
  timeZone: string;
}

export const toUsersReportParams = ({
  createdPeriod,
  userUuids,
  includeInactive,
  orientation,
}: UsersReportForm): UsersReportParams => ({
  createdFrom: createdPeriod?.[0].format(DATE_ONLY_FORMAT),
  createdTo: createdPeriod?.[1].format(DATE_ONLY_FORMAT),
  userUuids,
  includeInactive,
  orientation,
  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
});
