import {
  keepPreviousData,
  type QueryKey,
  useQueries,
  useQuery,
  type UseQueryOptions,
} from '@tanstack/react-query';
import { Empty, Select, type SelectProps, Space, Spin } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDebouncedValue } from '@/shared/hooks/use-debounced-value';

export const REFERENCE_SEARCH_DEBOUNCE_MS = 300;

export interface Reference {
  uuid: string;
  name: string;
}

export interface ReferenceOption<TReference extends Reference = Reference> {
  value: string;
  label: string;
  reference?: TReference;
}

type ReferenceValue = string | string[];

type OwnSelectProps =
  | 'options'
  | 'showSearch'
  | 'filterOption'
  | 'onSearch'
  | 'searchValue'
  | 'loading'
  | 'notFoundContent'
  | 'labelRender'
  | 'labelInValue'
  | 'mode';

export interface ReferenceSelectProps<
  TReference extends Reference,
  TValue extends ReferenceValue,
  TListData,
  TListKey extends QueryKey,
  TDetail extends Reference,
  TDetailKey extends QueryKey,
> extends Omit<
  SelectProps<TValue, ReferenceOption<TReference>>,
  OwnSelectProps
> {
  listQuery: (
    search: string,
  ) => UseQueryOptions<TListData, Error, readonly TReference[], TListKey>;
  detailQuery: (
    uuid: string,
  ) => UseQueryOptions<TDetail, Error, TDetail, TDetailKey>;
  mode?: 'multiple';
  exclude?: readonly string[];
  references?: readonly Reference[];
}

const toUuids = (value: ReferenceValue | null | undefined): string[] => {
  if (value == null) {
    return [];
  }

  return Array.isArray(value) ? value : [value];
};

export const ReferenceSelect = <
  TReference extends Reference,
  TValue extends ReferenceValue = string,
  TListData = unknown,
  TListKey extends QueryKey = QueryKey,
  TDetail extends Reference = Reference,
  TDetailKey extends QueryKey = QueryKey,
>({
  listQuery,
  detailQuery,
  exclude = [],
  references = [],
  value,
  onSelect,
  onOpenChange,
  ...selectProps
}: ReferenceSelectProps<
  TReference,
  TValue,
  TListData,
  TListKey,
  TDetail,
  TDetailKey
>) => {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(
    search.trim(),
    REFERENCE_SEARCH_DEBOUNCE_MS,
  );
  const list = useQuery({
    ...listQuery(debouncedSearch),
    placeholderData: keepPreviousData,
  });
  const items = list.data;
  const [seenItems, setSeenItems] = useState<readonly TReference[]>();
  const [seenLabels, setSeenLabels] = useState<ReadonlyMap<string, string>>(
    () => new Map(),
  );

  if (items && items !== seenItems) {
    setSeenItems(items);
    setSeenLabels(
      (current) =>
        new Map([
          ...current,
          ...items.map(({ uuid, name }) => [uuid, name] as const),
        ]),
    );
  }

  const labels = new Map([
    ...references.map(({ uuid, name }) => [uuid, name] as const),
    ...seenLabels,
    ...(items ?? []).map(({ uuid, name }) => [uuid, name] as const),
  ]);
  const selected = toUuids(value);
  const unresolved = selected.filter((uuid) => !labels.has(uuid));
  const details = useQueries({
    queries: unresolved.map((uuid) => ({
      ...detailQuery(uuid),
      select: ({ name }: TDetail) => name,
      enabled: list.isFetched,
    })),
  });
  const pending = new Set<string>();

  details.forEach(({ data: name, isPending }, index) => {
    if (name !== undefined) {
      labels.set(unresolved[index], name);
    } else if (isPending) {
      pending.add(unresolved[index]);
    }
  });

  const listed = items ?? [];
  const knownOptions = debouncedSearch
    ? []
    : references
        .filter(({ uuid }) => !listed.some((item) => item.uuid === uuid))
        .map(({ uuid, name }) => ({ value: uuid, label: name }));
  const hidden = new Set(exclude.filter((uuid) => !selected.includes(uuid)));
  const options = [
    ...listed.map((reference) => ({
      value: reference.uuid,
      label: reference.name,
      reference,
    })),
    ...knownOptions,
  ].filter(({ value: uuid }) => !hidden.has(uuid));

  return (
    <Select<TValue, ReferenceOption<TReference>>
      {...selectProps}
      value={value}
      showSearch={{
        filterOption: false,
        searchValue: search,
        onSearch: setSearch,
      }}
      options={options}
      loading={list.isFetching}
      notFoundContent={
        list.isFetching ? (
          <Space>
            <Spin size="small" />
            {t('referenceSelect.loading')}
          </Space>
        ) : (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={t('referenceSelect.empty')}
          />
        )
      }
      labelRender={({ value: uuid, label }) => {
        const key = String(uuid);

        if (labels.has(key)) {
          return labels.get(key);
        }

        return pending.has(key) ? <Spin size="small" /> : (label ?? key);
      }}
      onSelect={(...args) => {
        setSearch('');
        onSelect?.(...args);
      }}
      onOpenChange={(open) => {
        if (!open) {
          setSearch('');
        }
        onOpenChange?.(open);
      }}
    />
  );
};
