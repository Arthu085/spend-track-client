import { fireEvent, screen, waitFor } from '@testing-library/react';
import { expect } from 'vitest';

export const columnHeader = (title: string) => {
  const header = screen
    .getAllByRole('columnheader')
    .find((element) => element.textContent?.trim() === title);

  if (!header) {
    throw new Error(`No column header shows "${title}"`);
  }

  return header;
};

// Clicking a sortable header cycles ascending, descending, and the server's
// default order; every step must reach the API on the first page.
export const expectHeaderSortCycle = async (
  header: HTMLElement,
  lastParams: () => unknown,
  sortBy: string,
) => {
  fireEvent.click(header);
  await waitFor(() => {
    expect(lastParams()).toMatchObject({ page: 1, sortBy, sortOrder: 'ASC' });
  });
  expect(header).toHaveAttribute('aria-sort', 'ascending');

  fireEvent.click(header);
  await waitFor(() => {
    expect(lastParams()).toMatchObject({ page: 1, sortBy, sortOrder: 'DESC' });
  });
  expect(header).toHaveAttribute('aria-sort', 'descending');

  fireEvent.click(header);
  await waitFor(() => {
    expect(lastParams()).not.toHaveProperty('sortBy');
  });
  expect(header).not.toHaveAttribute('aria-sort');
};

export const expectSortableHeaders = (titles: string[]) => {
  for (const title of titles) {
    expect(columnHeader(title)).toHaveClass('ant-table-column-has-sorters');
  }
};
