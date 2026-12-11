import { z } from 'zod';
import {
  type ApiResponse,
  type PaginatedResponse,
  parseApiData,
  parseApiResponse,
  parsePaginatedResponse,
} from '@/core/http/api-envelope';
import { fetchPdf } from '@/core/http/fetch-pdf';
import { httpClient } from '@/core/http/http-client';
import type { RecordStatus } from '@/shared/domain/record-status.schema';
import type { ListSortParams } from '@/shared/list/use-list-sorting';
import type { AccountPayload } from '../domain/account-form.schemas';
import {
  type Account,
  accountSchema,
  accountSortBySchema,
} from '../domain/account.schema';
import type { AccountsReportParams } from '../domain/accounts-report';

export interface AccountListParams extends ListSortParams<
  z.infer<typeof accountSortBySchema>
> {
  page?: number;
  limit?: number;
  name?: string;
  status?: RecordStatus;
}

export interface UpdateAccountPayload extends Partial<AccountPayload> {
  uuid: string;
}

export interface UpdateAccountStatusPayload {
  uuid: string;
  status: RecordStatus;
}

export const fetchAccounts = async (
  params: AccountListParams = {},
): Promise<PaginatedResponse<Account>> => {
  const response = await httpClient.get<unknown>('/accounts', { params });

  return parsePaginatedResponse(accountSchema, response.data);
};

export const fetchAccount = async (uuid: string): Promise<Account> => {
  const response = await httpClient.get<unknown>(`/accounts/${uuid}`);

  return parseApiData(accountSchema, response.data);
};

export const createAccount = async (
  payload: AccountPayload,
): Promise<ApiResponse<Account>> => {
  const response = await httpClient.post<unknown>('/accounts', payload);

  return parseApiResponse(accountSchema, response.data);
};

export const updateAccount = async ({
  uuid,
  ...payload
}: UpdateAccountPayload): Promise<ApiResponse<Account>> => {
  const response = await httpClient.patch<unknown>(
    `/accounts/${uuid}`,
    payload,
  );

  return parseApiResponse(accountSchema, response.data);
};

export const updateAccountStatus = async ({
  uuid,
  status,
}: UpdateAccountStatusPayload): Promise<ApiResponse<Account>> => {
  const response = await httpClient.put<unknown>(`/accounts/${uuid}/status`, {
    status,
  });

  return parseApiResponse(accountSchema, response.data);
};

export const deleteAccount = async (
  uuid: string,
): Promise<ApiResponse<null>> => {
  const response = await httpClient.delete<unknown>(`/accounts/${uuid}`);

  return parseApiResponse(z.null(), response.data);
};

export const fetchAccountsReport = (
  params: AccountsReportParams,
): Promise<Blob> => fetchPdf('/accounts/reports/list', { params });
