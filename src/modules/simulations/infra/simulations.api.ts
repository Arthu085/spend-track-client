import { parseApiData } from '@/core/http/api-envelope';
import { httpClient } from '@/core/http/http-client';
import {
  type SimulatedItem,
  type Simulation,
  simulationSchema,
} from '../domain/simulation.schema';

export const simulateMonths = async (
  items: readonly SimulatedItem[],
): Promise<Simulation> => {
  const response = await httpClient.post<unknown>('/simulations', { items });

  return parseApiData(simulationSchema, response.data);
};
