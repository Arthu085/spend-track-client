import { useMutation } from '@tanstack/react-query';
import { openPdf } from '@/shared/files/open-pdf';

interface OpenReportVariables {
  fetchReport: () => Promise<Blob>;
  fileName: string;
}

export const useOpenReport = () =>
  useMutation({
    mutationFn: async ({ fetchReport, fileName }: OpenReportVariables) => {
      openPdf(await fetchReport(), fileName);
    },
  });
