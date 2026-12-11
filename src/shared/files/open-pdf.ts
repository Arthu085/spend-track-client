export const TAB_CLOSED_CHECK_MS = 1_000;
export const DOWNLOAD_URL_LIFETIME_MS = 60_000;

// Browsers read the object URL again when the tab is reloaded or its PDF is saved, so the URL is
// released only once the tab is closed.
const releaseWhenClosed = (tab: Window, url: string) => {
  const timer = setInterval(() => {
    if (tab.closed) {
      clearInterval(timer);
      URL.revokeObjectURL(url);
    }
  }, TAB_CLOSED_CHECK_MS);
};

const download = (url: string, fileName: string) => {
  const link = document.createElement('a');

  link.href = url;
  link.download = fileName;
  link.click();

  setTimeout(() => URL.revokeObjectURL(url), DOWNLOAD_URL_LIFETIME_MS);
};

// Browsers block tabs opened too long after the user's click, so a PDF that takes longer to arrive is
// downloaded instead.
export const openPdf = (pdf: Blob, fileName: string): void => {
  const url = URL.createObjectURL(pdf);
  const tab = window.open(url, '_blank');

  if (tab) {
    releaseWhenClosed(tab, url);
  } else {
    download(url, fileName);
  }
};
