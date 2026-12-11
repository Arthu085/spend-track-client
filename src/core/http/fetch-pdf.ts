import { type AxiosRequestConfig, isAxiosError } from 'axios';
import { z } from 'zod';
import { httpClient } from './http-client';

const PDF_TIMEOUT_MS = 30_000;

const pdfSchema = z
  .instanceof(Blob)
  .refine(({ type }) => type === 'application/pdf');

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

export const fetchPdf = async (
  url: string,
  config: Pick<AxiosRequestConfig, 'params' | 'paramsSerializer'> = {},
): Promise<Blob> => {
  try {
    const response = await httpClient.get<unknown>(url, {
      ...config,
      responseType: 'blob',
      timeout: PDF_TIMEOUT_MS,
    });

    return pdfSchema.parse(response.data);
  } catch (error) {
    if (isAxiosError<unknown>(error) && error.response?.data instanceof Blob) {
      error.response.data = parseJson(await error.response.data.text());
    }

    throw error;
  }
};
