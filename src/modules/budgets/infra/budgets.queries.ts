import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type { ApiResponse } from '@/core/http/api-envelope';
import { getHttpStatus } from '@/core/http/api-error';
import { dashboardKey } from '@/modules/dashboard/infra/dashboard.queries';
import type { MonthRef } from '@/shared/date/month-ref';
import { useApiSuccessMessage } from '@/shared/feedback/use-api-success-message';
import {
  createBudget,
  deleteBudget,
  fetchBudget,
  updateBudget,
} from './budgets.api';
import { budgetsKey } from './budgets.keys';

export const budgetQueryOptions = (month: MonthRef) =>
  queryOptions({
    queryKey: [...budgetsKey, month.year, month.month],
    queryFn: () => fetchBudget(month),
  });

export const useBudget = (month: MonthRef) =>
  useQuery(budgetQueryOptions(month));

const useInvalidateBudgets = () => {
  const queryClient = useQueryClient();

  return () =>
    Promise.all(
      [budgetsKey, dashboardKey].map((queryKey) =>
        queryClient.invalidateQueries({ queryKey }),
      ),
    );
};

const useBudgetMutation = <TVariables, TData>(
  mutationFn: (variables: TVariables) => Promise<ApiResponse<TData>>,
  refreshesOnError: (error: Error) => boolean = () => false,
) => {
  const invalidateBudgets = useInvalidateBudgets();
  const showSuccessMessage = useApiSuccessMessage();

  return useMutation({
    mutationFn,
    onSuccess: async (response) => {
      showSuccessMessage(response);
      await invalidateBudgets();
    },
    onError: async (error) => {
      if (refreshesOnError(error)) {
        await invalidateBudgets();
      }
    },
  });
};

export const isBudgetAlreadyCreated = (error: Error) =>
  getHttpStatus(error) === 409;

export const useCreateBudget = () =>
  useBudgetMutation(createBudget, isBudgetAlreadyCreated);

export const useUpdateBudget = () => useBudgetMutation(updateBudget);

export const useDeleteBudget = () => useBudgetMutation(deleteBudget);
