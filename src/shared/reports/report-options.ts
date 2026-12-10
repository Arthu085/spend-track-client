import dayjs, { type Dayjs } from 'dayjs';
import { DATE_ONLY_FORMAT } from '@/shared/date/date-only';

export const REPORT_ORIENTATIONS = ['PORTRAIT', 'LANDSCAPE'] as const;

export type ReportOrientation = (typeof REPORT_ORIENTATIONS)[number];

export const DEFAULT_REPORT_ORIENTATION: ReportOrientation = 'PORTRAIT';

export type ReportPeriod = [Dayjs, Dayjs] | null;

export interface ReportFormBase {
  orientation: ReportOrientation;
}

export interface ReportParamsBase {
  orientation: ReportOrientation;
  timeZone: string;
}

export const reportParamsBase = ({
  orientation,
}: ReportFormBase): ReportParamsBase => ({
  orientation,
  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
});

export const reportPeriodParams = (period?: ReportPeriod) => ({
  from: period?.[0].format(DATE_ONLY_FORMAT),
  to: period?.[1].format(DATE_ONLY_FORMAT),
});

export const toReportPeriod = ({
  from,
  to,
}: {
  from: string;
  to: string;
}): ReportPeriod => [dayjs(from), dayjs(to)];
