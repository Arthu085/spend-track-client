import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PDF_URL, stubPdfTab } from '@/test/pdf-tab';
import {
  DOWNLOAD_URL_LIFETIME_MS,
  openPdf,
  TAB_CLOSED_CHECK_MS,
} from '../open-pdf';

const pdf = new Blob(['%PDF-'], { type: 'application/pdf' });

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('openPdf', () => {
  it('opens the PDF in a new tab', () => {
    const { open, createObjectURL, downloads } = stubPdfTab();

    openPdf(pdf, 'Report.pdf');

    expect(createObjectURL).toHaveBeenCalledWith(pdf);
    expect(open).toHaveBeenCalledExactlyOnceWith(PDF_URL, '_blank');
    expect(downloads).toEqual([]);
  });

  it('keeps the object URL while the tab is open and releases it once closed', () => {
    const { tab, revokeObjectURL } = stubPdfTab();

    openPdf(pdf, 'Report.pdf');
    vi.advanceTimersByTime(60 * TAB_CLOSED_CHECK_MS);
    expect(revokeObjectURL).not.toHaveBeenCalled();

    tab.closed = true;
    vi.advanceTimersByTime(TAB_CLOSED_CHECK_MS);
    expect(revokeObjectURL).toHaveBeenCalledExactlyOnceWith(PDF_URL);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('downloads the file when the tab is blocked', () => {
    const { downloads, revokeObjectURL } = stubPdfTab({ blocked: true });

    openPdf(pdf, 'Report.pdf');

    expect(downloads).toEqual([{ href: PDF_URL, fileName: 'Report.pdf' }]);
    expect(revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(DOWNLOAD_URL_LIFETIME_MS);
    expect(revokeObjectURL).toHaveBeenCalledExactlyOnceWith(PDF_URL);
  });
});
