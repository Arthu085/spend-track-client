import { vi } from 'vitest';

export const PDF_URL = 'blob:report';

// jsdom implements neither object URLs nor opening tabs.
export const stubPdfTab = ({ blocked = false } = {}) => {
  const tab = { closed: false };
  const open = vi
    .spyOn(window, 'open')
    .mockReturnValue(blocked ? null : (tab as unknown as Window));
  const createObjectURL = vi.fn(() => PDF_URL);
  const revokeObjectURL = vi.fn();
  const downloads: { href: string; fileName: string }[] = [];

  Object.assign(URL, { createObjectURL, revokeObjectURL });
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    downloads.push({ href: this.href, fileName: this.download });
  });

  return { tab, open, createObjectURL, revokeObjectURL, downloads };
};
