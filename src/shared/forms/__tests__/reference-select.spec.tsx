import { QueryClientProvider, queryOptions } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { Form } from 'antd';
import type { InternalAxiosRequestConfig } from 'axios';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createQueryClient } from '@/core/config/query-client.config';
import { httpClient } from '@/core/http/http-client';
import i18n from '@/core/i18n/i18n.config';
import {
  requestKey,
  type StubResponse,
  stubHttpRoutes,
} from '@/test/http-stub';
import {
  REFERENCE_SEARCH_DEBOUNCE_MS,
  ReferenceSelect,
  type ReferenceSelectProps,
} from '../reference-select';

const itemSchema = z.object({ uuid: z.string(), name: z.string() });

type Item = z.infer<typeof itemSchema>;

const item = (index: number, name: string): Item => ({
  uuid: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
  name,
});

const alpha = item(1, 'Alpha');
const beta = item(2, 'Beta');
const zeta = item(3, 'Zeta');
const omega = item(4, 'Omega');
const firstPage = [alpha, beta];
const everyItem = [alpha, beta, zeta, omega];

const itemsQuery = (search: string) =>
  queryOptions({
    queryKey: ['items', search],
    queryFn: async () => {
      const response = await httpClient.get<unknown>('/items', {
        params: search ? { name: search } : {},
      });

      return z.array(itemSchema).parse(response.data);
    },
  });

const itemQuery = (uuid: string) =>
  queryOptions({
    queryKey: ['items', 'detail', uuid],
    queryFn: async () => {
      const response = await httpClient.get<unknown>(`/items/${uuid}`);

      return itemSchema.parse(response.data);
    },
  });

const searchItems = ({ params }: InternalAxiosRequestConfig): StubResponse => {
  const { name } = (params ?? {}) as { name?: string };

  return {
    status: 200,
    data: name
      ? everyItem.filter((entry) =>
          entry.name.toLowerCase().includes(name.toLowerCase()),
        )
      : firstPage,
  };
};

type ItemSelectProps = Partial<
  ReferenceSelectProps<
    Item,
    string | string[],
    Item[],
    string[],
    Item,
    string[]
  >
>;

const renderSelect = ({
  initialValue,
  routes = {},
  ...props
}: ItemSelectProps & {
  initialValue?: string | string[];
  routes?: Record<
    string,
    StubResponse | ((config: InternalAxiosRequestConfig) => StubResponse)
  >;
} = {}) => {
  const requests = stubHttpRoutes(httpClient, {
    'GET /items': searchItems,
    ...routes,
  });
  const { container } = render(
    <QueryClientProvider client={createQueryClient()}>
      <Form initialValues={{ item: initialValue }}>
        <Form.Item name="item" label="Item">
          <ReferenceSelect
            listQuery={itemsQuery}
            detailQuery={itemQuery}
            allowClear
            {...props}
          />
        </Form.Item>
      </Form>
    </QueryClientProvider>,
  );
  const sent = (key: string) =>
    requests.filter((request) => requestKey(request) === key);

  return { container, sent };
};

const input = () => screen.getByLabelText('Item');

const open = () => {
  fireEvent.mouseDown(input());
};

const type = (value: string) => {
  fireEvent.change(input(), { target: { value } });
};

const choose = async (name: string) => {
  fireEvent.click(await screen.findByTitle(name));
};

const optionTitles = () =>
  Array.from(document.querySelectorAll('.ant-select-item-option')).map(
    (option) => option.getAttribute('title'),
  );

describe('ReferenceSelect', () => {
  it('shows the first page and searches on the server after a pause in typing', async () => {
    const { sent } = renderSelect();

    open();
    await choose(alpha.name);
    expect(sent('GET /items')[0].params).toEqual({});

    open();
    type('z');
    type('ze');
    type(' zet ');

    expect(await screen.findByTitle(zeta.name)).toBeInTheDocument();
    expect(sent('GET /items')).toHaveLength(2);
    expect(sent('GET /items')[1].params).toEqual({ name: 'zet' });
    expect(optionTitles()).toEqual([zeta.name]);
  });

  it('keeps the label of a value chosen from a search once the search changes', async () => {
    const { container, sent } = renderSelect();

    open();
    type('omega');
    await choose(omega.name);
    // Selecting clears the search, so the first page, without Omega, returns after the debounce.
    await act(
      () =>
        new Promise((resolve) => {
          setTimeout(resolve, REFERENCE_SEARCH_DEBOUNCE_MS * 2);
        }),
    );

    expect(within(container).getByTitle(omega.name)).toBeInTheDocument();
    expect(sent(`GET /items/${omega.uuid}`)).toHaveLength(0);
  });

  it('selects several values and keeps every label in multiple mode', async () => {
    const { container } = renderSelect({ mode: 'multiple' });

    open();
    await choose(alpha.name);
    type('zeta');
    await waitFor(() => {
      expect(optionTitles()).toEqual([zeta.name]);
    });
    await choose(zeta.name);

    expect(within(container).getByText(alpha.name)).toBeInTheDocument();
    expect(within(container).getByText(zeta.name)).toBeInTheDocument();
  });

  it('resolves the label of a selected value outside the first page through the detail route', async () => {
    const { container, sent } = renderSelect({
      initialValue: omega.uuid,
      routes: { [`GET /items/${omega.uuid}`]: { status: 200, data: omega } },
    });

    expect(await within(container).findByText(omega.name)).toBeInTheDocument();
    expect(sent(`GET /items/${omega.uuid}`)).toHaveLength(1);
  });

  it('labels a selected value from the first page without the detail route', async () => {
    const { container, sent } = renderSelect({ initialValue: beta.uuid });

    expect(await within(container).findByText(beta.name)).toBeInTheDocument();
    expect(sent(`GET /items/${beta.uuid}`)).toHaveLength(0);
  });

  it('labels known references without a request and offers them until a search', async () => {
    const archived = item(5, 'Archived');
    const { container, sent } = renderSelect({
      initialValue: archived.uuid,
      references: [archived],
    });

    expect(
      await within(container).findByTitle(archived.name),
    ).toBeInTheDocument();
    open();
    await waitFor(() => {
      expect(optionTitles()).toEqual([alpha.name, beta.name, archived.name]);
    });

    type('zeta');

    await waitFor(() => {
      expect(optionTitles()).toEqual([zeta.name]);
    });
    expect(sent(`GET /items/${archived.uuid}`)).toHaveLength(0);
  });

  it('hides excluded values from the options', async () => {
    renderSelect({ exclude: [alpha.uuid] });

    open();
    expect(await screen.findByTitle(beta.name)).toBeInTheDocument();
    expect(optionTitles()).toEqual([beta.name]);
  });

  it('says when the search finds nothing', async () => {
    renderSelect();

    open();
    type('nothing');

    expect(
      await screen.findByText(i18n.t('referenceSelect.empty')),
    ).toBeInTheDocument();
  });

  it('shows a loading state while the first page loads', async () => {
    stubHttpRoutes(httpClient, {});
    httpClient.defaults.adapter = () => new Promise(() => undefined);
    render(
      <QueryClientProvider client={createQueryClient()}>
        <Form>
          <Form.Item name="item" label="Item">
            <ReferenceSelect listQuery={itemsQuery} detailQuery={itemQuery} />
          </Form.Item>
        </Form>
      </QueryClientProvider>,
    );

    open();

    expect(
      await screen.findByText(i18n.t('referenceSelect.loading')),
    ).toBeInTheDocument();
  });
});
