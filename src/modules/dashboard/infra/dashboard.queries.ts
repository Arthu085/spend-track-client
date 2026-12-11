import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { MonthRef } from '@/shared/date/month-ref';
import { fetchDashboard } from './dashboard.api';

export const dashboardKey = ['dashboard'] as const;

export const useDashboard = (
  month?: MonthRef,
  { enabled = true }: { enabled?: boolean } = {},
) =>
  useQuery({
    queryKey: [...dashboardKey, month ?? 'default'],
    queryFn: () => fetchDashboard(month),
    placeholderData: keepPreviousData,
    enabled,
  });
