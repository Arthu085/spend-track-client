import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type { ApiResponse } from '@/core/http/api-envelope';
import { accountsKey } from '@/modules/accounts/infra/accounts.queries';
import { creditCardsKey } from '@/modules/credit-cards/infra/credit-cards.keys';
import { dashboardKey } from '@/modules/dashboard/infra/dashboard.queries';
import { investmentsKey } from '@/modules/investments/infra/investments.keys';
import { transactionsKey } from '@/modules/transactions/infra/transactions.keys';
import { useApiSuccessMessage } from '@/shared/feedback/use-api-success-message';
import { MAX_PAGE_SIZE } from '@/shared/list/use-list-params';
import { recurringContributionAmount } from '../domain/recurrence.schema';
import {
  acceptAdditionalContribution,
  cancelRecurrenceOccurrence,
  confirmRecurrenceOccurrence,
  createRecurrence,
  endRecurrence,
  fetchRecurrenceOccurrences,
  fetchRecurrences,
  type RecurrenceListParams,
  type RecurrenceOccurrenceListParams,
  updateRecurrence,
  updateRecurrenceOccurrence,
  updateRecurrenceState,
} from './recurrences.api';
import { recurrencesKey } from './recurrences.keys';

export const useRecurrences = (params: RecurrenceListParams = {}) =>
  useQuery({
    queryKey: [...recurrencesKey, 'list', params],
    queryFn: () => fetchRecurrences(params),
    placeholderData: keepPreviousData,
  });

const activeContributionsParams: RecurrenceListParams = {
  type: 'INVESTMENT_CONTRIBUTION',
  state: 'ACTIVE',
  limit: MAX_PAGE_SIZE,
};

export const useRecurringContributionAmount = (
  investmentUuid: string | undefined,
  { enabled = true }: { enabled?: boolean } = {},
) =>
  useQuery({
    queryKey: [...recurrencesKey, 'list', activeContributionsParams],
    queryFn: () => fetchRecurrences(activeContributionsParams),
    enabled: enabled && investmentUuid !== undefined,
    select: ({ data }) =>
      investmentUuid === undefined
        ? undefined
        : recurringContributionAmount(data, investmentUuid),
  });

export const useRecurrenceOccurrences = (
  uuid: string | undefined,
  params: RecurrenceOccurrenceListParams = {},
) =>
  useQuery({
    queryKey: [...recurrencesKey, 'occurrences', uuid, params],
    queryFn: () => fetchRecurrenceOccurrences(uuid ?? '', params),
    enabled: uuid !== undefined,
    placeholderData: keepPreviousData,
  });

const useRecurrenceMutation = <TVariables, TData>(
  mutationFn: (variables: TVariables) => Promise<ApiResponse<TData>>,
  refreshOnError = false,
) => {
  const queryClient = useQueryClient();
  const showSuccessMessage = useApiSuccessMessage();

  const refresh = () =>
    Promise.all(
      [
        recurrencesKey,
        transactionsKey,
        creditCardsKey,
        dashboardKey,
        accountsKey,
        investmentsKey,
      ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
    );

  return useMutation({
    mutationFn,
    onSuccess: async (response) => {
      showSuccessMessage(response);
      await refresh();
    },
    onError: async () => {
      if (refreshOnError) {
        await refresh();
      }
    },
  });
};

export const useCreateRecurrence = () =>
  useRecurrenceMutation(createRecurrence);

export const useUpdateRecurrence = () =>
  useRecurrenceMutation(updateRecurrence);

export const useUpdateRecurrenceState = () =>
  useRecurrenceMutation(updateRecurrenceState);

export const useEndRecurrence = () => useRecurrenceMutation(endRecurrence);

export const useUpdateRecurrenceOccurrence = () =>
  useRecurrenceMutation(updateRecurrenceOccurrence);

export const useConfirmRecurrenceOccurrence = () =>
  useRecurrenceMutation(confirmRecurrenceOccurrence);

export const useCancelRecurrenceOccurrence = () =>
  useRecurrenceMutation(cancelRecurrenceOccurrence);

export const useAcceptAdditionalContribution = () =>
  useRecurrenceMutation(acceptAdditionalContribution, true);
