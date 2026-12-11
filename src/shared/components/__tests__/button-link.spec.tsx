import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it } from 'vitest';
import { ButtonLink } from '../button-link';

const renderLink = () =>
  render(
    <MemoryRouter initialEntries={['/cards']}>
      <Routes>
        <Route
          path="/cards"
          element={<ButtonLink to="/purchases?page=2">Purchases</ButtonLink>}
        />
        <Route path="/purchases" element="Purchases page" />
      </Routes>
    </MemoryRouter>,
  );

describe('ButtonLink', () => {
  it('is a link that navigates without reloading the page', () => {
    renderLink();

    const link = screen.getByRole('link', { name: 'Purchases' });

    expect(link).toHaveAttribute('href', '/purchases?page=2');
    expect(fireEvent.click(link)).toBe(false);
    expect(screen.getByText('Purchases page')).toBeInTheDocument();
  });

  it('leaves clicks that open a new tab to the browser', () => {
    renderLink();

    let handledByRouter: boolean | undefined;

    // Runs after React's handlers and stops jsdom from attempting the navigation.
    window.addEventListener(
      'click',
      (event) => {
        handledByRouter = event.defaultPrevented;
        event.preventDefault();
      },
      { once: true },
    );
    fireEvent.click(screen.getByRole('link', { name: 'Purchases' }), {
      ctrlKey: true,
    });

    expect(handledByRouter).toBe(false);
    expect(screen.queryByText('Purchases page')).not.toBeInTheDocument();
  });
});
