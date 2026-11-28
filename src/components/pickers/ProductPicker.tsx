import { useMemo, useState } from 'react';
import { useProductsList, usePublicProductsList } from '@/features/products/api';
import type { ProductStatus } from '@/features/products/types';
import { AutocompleteField } from './AutocompleteField';
import type { PickerOption } from './PickerDialog';

interface CommonProps {
  /**
   * Which catalogue to read.
   *
   * `admin` is the back-office list across every status, and is gated to
   * oversight roles. `public` is the live catalogue any signed-in user may
   * read — the right source for a role like a promoter, who only ever links
   * to something a shopper can buy.
   */
  source?: 'admin' | 'public';
  /** Defaults to LIVE (the most common case — pick something users can buy). */
  status?: ProductStatus;
  /** Optional category scope. */
  categoryId?: string;
  placeholder?: string;
  /** Floating label, so the picker lines up with the fields beside it. */
  label?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
}

interface SingleProps extends CommonProps {
  multi?: false;
  value: string | null;
  onChange: (id: string | null) => void;
}

interface MultiProps extends CommonProps {
  multi: true;
  values: string[];
  onChange: (ids: string[]) => void;
}

type ProductPickerProps = SingleProps | MultiProps;

const PAGE_LIMIT = 100;

export const ProductPicker = (props: ProductPickerProps) => {
  const [search, setSearch] = useState('');
  const isPublic = props.source === 'public';

  // Both hooks are called every render — React requires it — but only the one
  // this picker is reading is enabled to fetch.
  const adminList = useProductsList({
    status: props.status ?? 'LIVE',
    category: props.categoryId,
    q: search || undefined,
    page: 1,
    limit: PAGE_LIMIT,
    enabled: !isPublic,
  });
  const publicList = usePublicProductsList({
    q: search || undefined,
    page: 1,
    limit: PAGE_LIMIT,
    enabled: isPublic,
  });
  const { data, isLoading } = isPublic ? publicList : adminList;

  const options = useMemo<PickerOption[]>(
    () =>
      (data?.items ?? []).map((p) => ({
        id: p.id,
        label: p.name,
        detail: `${p.unit} · ${p.status}`,
      })),
    [data],
  );

  if (props.multi) {
    return (
      <AutocompleteField
        multi
        options={options}
        values={props.values}
        onChange={props.onChange}
        loading={isLoading}
        label={props.label}
        required={props.required}
        disabled={props.disabled}
        placeholder={props.placeholder ?? 'Pick products…'}
        onSearch={setSearch}
      />
    );
  }

  return (
    <AutocompleteField
      options={options}
      value={props.value}
      onChange={props.onChange}
      loading={isLoading}
      label={props.label}
      required={props.required}
      disabled={props.disabled}
      placeholder={props.placeholder ?? 'Pick a product…'}
      onSearch={setSearch}
    />
  );
};
