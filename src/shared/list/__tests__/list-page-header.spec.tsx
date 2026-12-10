import { render, screen } from '@testing-library/react';
import { Button } from 'antd';
import { describe, expect, it, vi } from 'vitest';
import { createMatchMedia } from '@/test/match-media';
import { ListPageHeader } from '../list-page-header';

const renderHeader = (width: number) => {
  vi.spyOn(window, 'matchMedia').mockImplementation(createMatchMedia(width));
  render(
    <ListPageHeader
      title="Users"
      primaryAction={<Button type="primary">Create</Button>}
      secondaryActions={<Button>Print</Button>}
    />,
  );

  const buttons = screen.getAllByRole('button');

  return {
    names: buttons.map(({ textContent }) => textContent),
    actions: buttons[0].parentElement,
  };
};

describe('ListPageHeader', () => {
  it('shows the actions in one row, with the primary one last', () => {
    const { names, actions } = renderHeader(576);

    expect(names).toEqual(['Print', 'Create']);
    expect(actions).not.toHaveClass('ant-flex-vertical');
  });

  it('stacks full-width actions on phones, with the primary one first', () => {
    const { names, actions } = renderHeader(575);

    expect(names).toEqual(['Create', 'Print']);
    expect(actions).toHaveClass('ant-flex-vertical', 'ant-flex-align-stretch');
  });

  it('shows the description outside the heading', () => {
    render(<ListPageHeader title="Investments" description="Your goals" />);

    expect(
      screen.getByRole('heading', { name: 'Investments' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Your goals')).toBeInTheDocument();
  });

  it('shows only the title when there are no actions', () => {
    render(<ListPageHeader title="Roles" primaryAction={false} />);

    expect(screen.getByRole('heading', { name: 'Roles' })).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
