import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { dashboardKey } from '@/modules/dashboard/infra/dashboard.queries';
import type { SimulatedItem } from '../domain/simulation.schema';
import { simulateMonths } from './simulations.api';

export const useSimulation = (items: readonly SimulatedItem[]) =>
  useQuery({
    queryKey: [...dashboardKey, 'simulation', items],
    queryFn: () => simulateMonths(items),
    placeholderData: keepPreviousData,
  });
