import {
  DEFAULT_REPORT_ORIENTATION,
  type ReportFormBase,
  type ReportParamsBase,
  reportParamsBase,
} from '@/shared/reports/report-options';
import type { RecurrenceFilters } from './recurrence-form.schemas';
import type { RecurrenceState, RecurrenceType } from './recurrence.schema';

interface RecurrencesReportFilters {
  type?: RecurrenceType;
  state?: RecurrenceState;
}

export interface RecurrencesReportForm
  extends ReportFormBase, RecurrencesReportFilters {}

export interface RecurrencesReportParams
  extends ReportParamsBase, RecurrencesReportFilters {}

export const recurrencesReportFormOf = ({
  type,
  state,
}: RecurrenceFilters): RecurrencesReportForm => ({
  type,
  state,
  orientation: DEFAULT_REPORT_ORIENTATION,
});

export const toRecurrencesReportParams = ({
  type,
  state,
  ...form
}: RecurrencesReportForm): RecurrencesReportParams => ({
  type,
  state,
  ...reportParamsBase(form),
});
