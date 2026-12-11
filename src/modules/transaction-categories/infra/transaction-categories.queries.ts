import {
  keepPreviousData,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type { ApiResponse } from '@/core/http/api-envelope';
import { budgetsKey } from '@/modules/budgets/infra/budgets.keys';
import { creditCardsKey } from '@/modules/credit-cards/infra/credit-cards.keys';
import { dashboardKey } from '@/modules/dashboard/infra/dashboard.queries';
import { recurrencesKey } from '@/modules/recurrences/infra/recurrences.keys';
import { transactionsKey } from '@/modules/transactions/infra/transactions.keys';
import { useApiSuccessMessage } from '@/shared/feedback/use-api-success-message';
import { MAX_PAGE_SIZE } from '@/shared/list/use-list-params';
import {
  type TransactionCategoryListParams,
  createTransactionCategory,
  deleteTransactionCategory,
  fetchTransactionCategories,
  fetchTransactionCategory,
  updateTransactionCategory,
  updateTransactionCategoryStatus,
} from './transaction-categories.api';

const transactionCategoriesKey = ['transaction-categories'] as const;

export const transactionCategoriesQuery = (
  params: TransactionCategoryListParams = {},
) =>
  queryOptions({
    queryKey: [...transactionCategoriesKey, 'list', params],
    queryFn: () => fetchTransactionCategories(params),
    placeholderData: keepPreviousData,
  });

export const transactionCategoryQuery = (uuid: string) =>
  queryOptions({
    queryKey: [...transactionCategoriesKey, 'detail', uuid],
    queryFn: () => fetchTransactionCategory(uuid),
  });

export const transactionCategoryReferencesQuery = ({
  name,
  ...params
}: TransactionCategoryListParams = {}) =>
  queryOptions({
    ...transactionCategoriesQuery({
      limit: MAX_PAGE_SIZE,
      ...params,
      name: name || undefined,
    }),
    select: ({ data }) => data,
  });

export const useTransactionCategories = (
  params: TransactionCategoryListParams = {},
) => useQuery(transactionCategoriesQuery(params));

const useTransactionCategoryMutation = <TVariables, TData>(
  mutationFn: (variables: TVariables) => Promise<ApiResponse<TData>>,
) => {
  const queryClient = useQueryClient();
  const showSuccessMessage = useApiSuccessMessage();

  return useMutation({
    mutationFn,
    onSuccess: async (response) => {
      showSuccessMessage(response);
      await Promise.all(
        [
          transactionCategoriesKey,
          dashboardKey,
          transactionsKey,
          creditCardsKey,
          recurrencesKey,
          budgetsKey,
        ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
    },
  });
};

export const useCreateTransactionCategory = () =>
  useTransactionCategoryMutation(createTransactionCategory);

export const useUpdateTransactionCategory = () =>
  useTransactionCategoryMutation(updateTransactionCategory);

export const useUpdateTransactionCategoryStatus = () =>
  useTransactionCategoryMutation(updateTransactionCategoryStatus);

export const useDeleteTransactionCategory = () =>
  useTransactionCategoryMutation(deleteTransactionCategory);
