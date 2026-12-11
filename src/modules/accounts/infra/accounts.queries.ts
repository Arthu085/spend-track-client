import {
  keepPreviousData,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type { ApiResponse } from '@/core/http/api-envelope';
import { creditCardsKey } from '@/modules/credit-cards/infra/credit-cards.keys';
import { dashboardKey } from '@/modules/dashboard/infra/dashboard.queries';
import { investmentsKey } from '@/modules/investments/infra/investments.keys';
import { recurrencesKey } from '@/modules/recurrences/infra/recurrences.keys';
import { transactionsKey } from '@/modules/transactions/infra/transactions.keys';
import { recordStatusSchema } from '@/shared/domain/record-status.schema';
import { useApiSuccessMessage } from '@/shared/feedback/use-api-success-message';
import { MAX_PAGE_SIZE } from '@/shared/list/use-list-params';
import {
  type AccountListParams,
  createAccount,
  deleteAccount,
  fetchAccount,
  fetchAccounts,
  updateAccount,
  updateAccountStatus,
} from './accounts.api';

export const accountsKey = ['accounts'] as const;

export const accountsQuery = (params: AccountListParams = {}) =>
  queryOptions({
    queryKey: [...accountsKey, 'list', params],
    queryFn: () => fetchAccounts(params),
    placeholderData: keepPreviousData,
  });

export const accountQuery = (uuid: string) =>
  queryOptions({
    queryKey: [...accountsKey, 'detail', uuid],
    queryFn: () => fetchAccount(uuid),
  });

export const accountReferencesQuery = ({
  name,
  ...params
}: AccountListParams = {}) =>
  queryOptions({
    ...accountsQuery({
      limit: MAX_PAGE_SIZE,
      ...params,
      name: name || undefined,
    }),
    select: ({ data }) => data,
  });

export const anyStatusAccountReferencesQuery = (name: string) =>
  queryOptions({
    queryKey: [...accountsKey, 'list', 'any-status', name],
    queryFn: async () => {
      const pages = await Promise.all(
        recordStatusSchema.options.map((status) =>
          fetchAccounts({
            status,
            name: name || undefined,
            limit: MAX_PAGE_SIZE,
          }),
        ),
      );

      return pages.flatMap(({ data }) => data);
    },
    placeholderData: keepPreviousData,
  });

export const useAccounts = (params: AccountListParams = {}) =>
  useQuery(accountsQuery(params));

const useAccountMutation = <TVariables, TData>(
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
          accountsKey,
          dashboardKey,
          transactionsKey,
          creditCardsKey,
          recurrencesKey,
          investmentsKey,
        ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
    },
  });
};

export const useCreateAccount = () => useAccountMutation(createAccount);

export const useUpdateAccount = () => useAccountMutation(updateAccount);

export const useUpdateAccountStatus = () =>
  useAccountMutation(updateAccountStatus);

export const useDeleteAccount = () => useAccountMutation(deleteAccount);
