import {
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type MutableRefObject,
  type ReactNode,
  type SyntheticEvent,
} from 'react';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Paper, { type PaperProps } from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import InputAdornment from '@mui/material/InputAdornment';
import CircularProgress from '@mui/material/CircularProgress';
import Autocomplete, { type AutocompleteCloseReason } from '@mui/material/Autocomplete';

import { Iconify } from '@/components/iconify';
import type { PickerOption } from './PickerDialog';

// ----------------------------------------------------------------------

interface DropdownSearchContextValue {
  query: string;
  onQueryChange: (q: string) => void;
  onClose: () => void;
  rootRef: MutableRefObject<HTMLDivElement | null>;
  paperRef: MutableRefObject<HTMLDivElement | null>;
  clickingPaperRef: MutableRefObject<boolean>;
  placeholder?: string;
}

const DropdownSearchContext = createContext<DropdownSearchContextValue | null>(null);

/**
 * Custom dropdown paper with a dedicated search bar at the top.
 *
 * Defined at module scope (reading state via context) so typing never remounts
 * the search input, and wired to stop mousedown/keydown propagation so MUI's
 * Autocomplete doesn't steal focus or intercept characters.
 */
const DropdownPaper = forwardRef<HTMLDivElement, PaperProps>(({ children, ...props }, ref) => {
  const ctx = useContext(DropdownSearchContext);

  const setRefs = useCallback(
    (node: HTMLDivElement | null) => {
      if (ctx) ctx.paperRef.current = node;
      if (typeof ref === 'function') {
        ref(node);
      } else if (ref) {
        ref.current = node;
      }
    },
    [ctx, ref],
  );

  if (!ctx) {
    return (
      <Paper ref={ref} {...props}>
        {children}
      </Paper>
    );
  }

  return (
    <Paper
      ref={setRefs}
      {...props}
      onMouseDownCapture={(e) => {
        props.onMouseDownCapture?.(e);
        ctx.clickingPaperRef.current = true;
        setTimeout(() => {
          ctx.clickingPaperRef.current = false;
        }, 0);
      }}
    >
      <Box
        sx={{ p: 1, borderBottom: 1, borderColor: 'divider' }}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation();
            ctx.onClose();
            return;
          }
          e.stopPropagation();
        }}
      >
        <TextField
          fullWidth
          size="small"
          value={ctx.query}
          onChange={(e) => ctx.onQueryChange(e.target.value)}
          onBlur={(e) => {
            const related = e.relatedTarget as Node | null;
            if (
              related &&
              !ctx.paperRef.current?.contains(related) &&
              !ctx.rootRef.current?.contains(related)
            ) {
              ctx.onClose();
            }
          }}
          placeholder={ctx.placeholder ?? 'Search…'}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <Iconify icon="eva:search-fill" sx={{ color: 'text.disabled' }} />
              </InputAdornment>
            ),
            endAdornment: ctx.query ? (
              <InputAdornment position="end">
                <IconButton
                  size="small"
                  edge="end"
                  aria-label="Clear search"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => ctx.onQueryChange('')}
                >
                  <Iconify width={16} icon="mingcute:close-line" />
                </IconButton>
              </InputAdornment>
            ) : null,
          }}
        />
      </Box>
      {children}
    </Paper>
  );
});

// ----------------------------------------------------------------------

type Common = {
  options: PickerOption[];
  loading?: boolean;
  disabled?: boolean;
  placeholder?: string;
  searchPlaceholder?: string;
  /** Filter loaded options client-side instead of relying solely on server `q`. */
  filterLocal?: boolean;
  error?: boolean;
  helperText?: ReactNode;
  /** Floating field label, so the picker lines up with the TextFields beside it. */
  label?: string;
  required?: boolean;
  /** Notify the parent's data hook of the typed query for server-side search. */
  onSearch?: (q: string) => void;
};

type SingleProps = Common & {
  multi?: false;
  value: string | null;
  onChange: (id: string | null) => void;
};

type MultiProps = Common & {
  multi: true;
  values: string[];
  onChange: (ids: string[]) => void;
};

export type AutocompleteFieldProps = SingleProps | MultiProps;

/**
 * Minimal (MUI) Autocomplete for the back-office entity pickers. Single + multi.
 * Caches every option it has seen by id, so a selected value keeps its label even
 * after the async search list no longer contains it.
 */
export function AutocompleteField(props: AutocompleteFieldProps) {
  const {
    options,
    loading,
    disabled,
    placeholder,
    searchPlaceholder,
    filterLocal,
    error,
    helperText,
    label,
    required,
    onSearch,
  } = props;

  const [open, setOpen] = useState(false);
  const [dropdownSearch, setDropdownSearch] = useState('');
  const rootRef = useRef<HTMLDivElement | null>(null);
  const paperRef = useRef<HTMLDivElement | null>(null);
  const clickingPaperRef = useRef(false);

  const cache = useRef(new Map<string, PickerOption>());
  options.forEach((o) => cache.current.set(o.id, o));
  const byId = (id: string): PickerOption => cache.current.get(id) ?? { id, label: id };

  // Ensure any selected id that isn't in the current search page is still listed.
  const selectedIds = props.multi ? props.values : props.value ? [props.value] : [];
  const present = new Set(options.map((o) => o.id));
  const merged = [...options, ...selectedIds.filter((id) => !present.has(id)).map(byId)];

  const closeDropdown = useCallback(() => {
    setOpen(false);
    setDropdownSearch('');
    onSearch?.('');
  }, [onSearch]);

  const handleDropdownSearch = useCallback(
    (next: string) => {
      setDropdownSearch(next);
      onSearch?.(next);
    },
    [onSearch],
  );

  // Close when clicking outside both the combobox and its dropdown paper while
  // focus is inside the dropdown's search input.
  useEffect(() => {
    if (!open) return undefined;
    const handleDocMouseDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (
        target &&
        !rootRef.current?.contains(target) &&
        !paperRef.current?.contains(target)
      ) {
        closeDropdown();
      }
    };
    document.addEventListener('mousedown', handleDocMouseDown);
    return () => document.removeEventListener('mousedown', handleDocMouseDown);
  }, [open, closeDropdown]);

  const onInput = (_e: SyntheticEvent, v: string, reason: string) => {
    if (reason === 'input') {
      onSearch?.(v);
    } else if ((reason === 'clear' || reason === 'reset') && !dropdownSearch) {
      onSearch?.('');
    }
  };

  const handleClose = (e: SyntheticEvent, reason: AutocompleteCloseReason) => {
    if (reason === 'blur') {
      const related = (e as FocusEvent<HTMLElement>).relatedTarget as Node | null;
      const active = document.activeElement;
      if (
        clickingPaperRef.current ||
        (related && paperRef.current?.contains(related)) ||
        (active && paperRef.current?.contains(active))
      ) {
        return;
      }
    }
    closeDropdown();
  };

  const filterOptions = useCallback(
    (opts: PickerOption[], state: { inputValue: string }) => {
      if (!filterLocal) return opts;
      const q = (dropdownSearch || state.inputValue).trim().toLowerCase();
      if (!q) return opts;
      return opts.filter(
        (o) =>
          o.label.toLowerCase().includes(q) ||
          (typeof o.detail === 'string' && o.detail.toLowerCase().includes(q)),
      );
    },
    [filterLocal, dropdownSearch],
  );

  const searchCtx = useMemo<DropdownSearchContextValue | null>(
    () =>
      onSearch || filterLocal
        ? {
            query: dropdownSearch,
            onQueryChange: handleDropdownSearch,
            onClose: closeDropdown,
            rootRef,
            paperRef,
            clickingPaperRef,
            placeholder: searchPlaceholder,
          }
        : null,
    [onSearch, filterLocal, dropdownSearch, handleDropdownSearch, closeDropdown, searchPlaceholder],
  );

  const renderInput = (params: React.ComponentProps<typeof TextField>) => (
    <TextField
      {...params}
      label={label}
      required={required}
      placeholder={placeholder}
      error={error}
      helperText={helperText}
      InputProps={{
        ...params.InputProps,
        endAdornment: (
          <>
            {loading ? <CircularProgress color="inherit" size={16} /> : null}
            {params.InputProps?.endAdornment}
          </>
        ),
      }}
    />
  );

  const renderOption = (liProps: React.HTMLAttributes<HTMLLIElement>, option: PickerOption) => (
    <Box component="li" {...liProps} key={option.id}>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="body2" noWrap>
          {option.label}
        </Typography>
        {option.detail && (
          <Typography variant="caption" sx={{ color: 'text.secondary' }} noWrap component="div">
            {option.detail}
          </Typography>
        )}
      </Box>
    </Box>
  );

  const shared = {
    open,
    onOpen: () => setOpen(true),
    onClose: handleClose,
    options: merged,
    loading,
    disabled,
    onInputChange: onInput,
    getOptionLabel: (o: PickerOption) => o.label,
    getOptionDisabled: (o: PickerOption) => Boolean(o.disabled),
    isOptionEqualToValue: (o: PickerOption, v: PickerOption) => o.id === v.id,
    filterOptions,
    PaperComponent: DropdownPaper,
    renderOption,
    renderInput,
  } as const;

  return (
    <DropdownSearchContext.Provider value={searchCtx}>
      <Box ref={rootRef}>
        {props.multi ? (
          <Autocomplete
            {...shared}
            multiple
            disableCloseOnSelect
            value={props.values.map(byId)}
            onChange={(_e, v) => props.onChange(v.map((o) => o.id))}
            renderTags={(value, getTagProps) =>
              value.map((option, index) => {
                const { key, ...tagProps } = getTagProps({ index });
                return <Chip {...tagProps} key={option.id} size="small" label={option.label} />;
              })
            }
          />
        ) : (
          <Autocomplete
            {...shared}
            value={props.value ? byId(props.value) : null}
            onChange={(_e, v) => {
              props.onChange(v ? v.id : null);
              closeDropdown();
            }}
          />
        )}
      </Box>
    </DropdownSearchContext.Provider>
  );
}
