import { AxiosError } from 'axios';
import { describe, expect, it } from 'vitest';
import i18n from '@/core/i18n/i18n.config';
import { type StubResponse, stubHttpRoutes } from '@/test/http-stub';
import { getApiErrorMessage, getHttpStatus } from '../api-error';
import { fetchPdf } from '../fetch-pdf';
import { httpClient } from '../http-client';

const stubReport = (response: StubResponse) =>
  stubHttpRoutes(httpClient, { 'GET /report': response });

const rejection = async (): Promise<unknown> => {
  try {
    await fetchPdf('/report');
  } catch (error) {
    return error;
  }

  throw new Error('Expected the request to fail.');
};

describe('fetchPdf', () => {
  it('requests a blob with a longer timeout than other requests', async () => {
    const pdf = new Blob(['%PDF-'], { type: 'application/pdf' });
    const requests = stubReport({ status: 200, data: pdf });

    await expect(fetchPdf('/report', { params: { id: 1 } })).resolves.toBe(pdf);
    expect(requests[0]).toMatchObject({
      params: { id: 1 },
      responseType: 'blob',
      timeout: 30_000,
    });
  });

  it('shows the API message of an error that arrived as a blob', async () => {
    stubReport({
      status: 422,
      data: new Blob([JSON.stringify({ message: 'No users found' })], {
        type: 'application/json',
      }),
    });

    const error = await rejection();

    expect(getHttpStatus(error)).toBe(422);
    expect(getApiErrorMessage(error)).toBe('No users found');
  });

  it('falls back to the generic message when the error body is not JSON', async () => {
    stubReport({ status: 502, data: new Blob(['<html>Bad gateway</html>']) });

    const error = await rejection();

    expect(error).toBeInstanceOf(AxiosError);
    expect(getApiErrorMessage(error)).toBe(i18n.t('apiErrors.unexpected'));
  });

  it('rejects a successful response that is not a PDF', async () => {
    stubReport({
      status: 200,
      data: new Blob(['<html></html>'], { type: 'text/html' }),
    });

    expect(getApiErrorMessage(await rejection())).toBe(
      i18n.t('apiErrors.unexpected'),
    );
  });
});
