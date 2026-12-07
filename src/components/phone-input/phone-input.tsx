import type { ChangeEvent, InputEvent as ReactInputEvent } from 'react';
import type { TextFieldProps } from '@mui/material/TextField';
import type { Value, Country } from 'react-phone-number-input/input';

import { useState, forwardRef, useCallback } from 'react';
import PhoneNumberInput from 'react-phone-number-input/input';

import Box from '@mui/material/Box';
import TextField from '@mui/material/TextField';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import { inputBaseClasses } from '@mui/material/InputBase';

import { Iconify } from '../iconify';
import { getCountryCode } from './utils';
import { CountryListPopover } from './list';

import type { PhoneInputProps } from './types';

const MAX_IN_DIGITS = 10;

// ----------------------------------------------------------------------

export const PhoneInput = forwardRef<HTMLDivElement, PhoneInputProps>(
  (
    {
      sx,
      size,
      value,
      label,
      onChange,
      placeholder,
      disableSelect,
      variant = 'outlined',
      country: inputCountryCode,
      ...other
    },
    ref
  ) => {
    const defaultCountryCode = getCountryCode(value, inputCountryCode);

    const [searchCountry, setSearchCountry] = useState('');

    const [selectedCountry, setSelectedCountry] = useState(defaultCountryCode);

    const hasLabel = !!label;

    // Guard against a null/undefined value — react-phone-number-input emits
    // `undefined` when the field is cleared or an invalid character is typed,
    // and a bare `value.replace(...)` on that would crash the whole screen.
    const cleanValue = (value ?? '').replace(/[\s-]+/g, '');

    // Always hand the parent a string, never `undefined`, so its state stays a
    // string and never trips the crash above on the next render.
    //
    // Indian numbers are capped at ten digits here rather than only on submit:
    // the field used to take as many digits as you cared to type and only
    // complain after the round-trip, which reads as the form losing your input.
    const handleChange = useCallback(
      (next?: Value) => {
        const raw = (next ?? '') as string;
        if (selectedCountry === 'IN') {
          const digits = raw.replace(/\D/g, '').replace(/^91/, '');
          if (digits.length > 10) return;
        }
        onChange(raw as Value);
      },
      [onChange, selectedCountry]
    );

    const handleClear = useCallback(() => {
      onChange('' as Value);
    }, [onChange]);

    return (
      <Box
        sx={{
          '--popover-button-mr': '12px',
          '--popover-button-height': '22px',
          '--popover-button-width': variant === 'standard' ? '48px' : '60px',
          position: 'relative',
          [`& .${inputBaseClasses.input}`]: {
            pl: 'calc(var(--popover-button-width) + var(--popover-button-mr))',
          },
          ...sx,
        }}
      >
        {!disableSelect && (
          <CountryListPopover
            searchCountry={searchCountry}
            countryCode={selectedCountry}
            onClickCountry={(inputValue: Country) => setSelectedCountry(inputValue)}
            onSearchCountry={(inputValue: string) => setSearchCountry(inputValue)}
            sx={{
              pl: variant === 'standard' ? 0 : 1.5,
              ...(variant === 'standard' &&
                hasLabel && {
                mt: size === 'small' ? '16px' : '20px',
              }),
              ...((variant === 'filled' || variant === 'outlined') && {
                mt: size === 'small' ? '8px' : '16px',
              }),
              ...(variant === 'filled' &&
                hasLabel && {
                mt: size === 'small' ? '21px' : '25px',
              }),
            }}
          />
        )}

        <PhoneNumberInput
          ref={ref}
          size={size}
          label={label}
          value={cleanValue}
          variant={variant}
          onChange={handleChange}
          hiddenLabel={!label}
          country={selectedCountry}
          inputComponent={CustomInput}
          data-max-digits={selectedCountry === 'IN' ? MAX_IN_DIGITS : undefined}
          InputLabelProps={{ shrink: true }}
          placeholder={placeholder ?? 'Enter phone number'}
          InputProps={{
            endAdornment: cleanValue && (
              <InputAdornment position="end">
                <IconButton size="small" edge="end" onClick={handleClear}>
                  <Iconify width={16} icon="mingcute:close-line" />
                </IconButton>
              </InputAdornment>
            ),
          }}
          {...other}
        />
      </Box>
    );
  }
);

// ----------------------------------------------------------------------

type CustomInputProps = TextFieldProps & {
  'data-max-digits'?: number;
};

/**
 * Wraps MUI TextField to enforce `data-max-digits` at the DOM input level.
 *
 * `react-phone-number-input/input` keeps its own internal `phoneDigits` state
 * and only re-syncs from `value` when `value` changes, so ignoring extra
 * digits in `onChange` alone leaves the extra digits visible in `<input>`.
 */
const CustomInput = forwardRef<HTMLInputElement, CustomInputProps>(
  ({ 'data-max-digits': maxDigits, onChange, inputProps, ...props }, ref) => {
    const existingOnBeforeInput = inputProps?.onBeforeInput;

    const handleBeforeInput = useCallback(
      (e: ReactInputEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        existingOnBeforeInput?.(e);
        if (e.defaultPrevented || !maxDigits) return;

        const input = e.currentTarget;
        const native = e.nativeEvent as InputEvent | undefined;
        // Let paste/autofill pass through to `handleChange` so oversized pastes
        // (or numbers with a `+91` prefix) are clamped rather than dropped.
        if (native?.inputType === 'insertFromPaste') return;

        const data = e.data ?? native?.data ?? '';
        const addedDigits = data.replace(/\D/g, '').length;
        if (!addedDigits) return;

        const selStart = input.selectionStart ?? input.value.length;
        const selEnd = input.selectionEnd ?? input.value.length;
        const selectedDigits = input.value.slice(selStart, selEnd).replace(/\D/g, '').length;
        const currentDigits = input.value.replace(/\D/g, '').length;
        if (currentDigits - selectedDigits + addedDigits > maxDigits) {
          e.preventDefault();
        }
      },
      [existingOnBeforeInput, maxDigits]
    );

    const handleChange = useCallback(
      (e: ChangeEvent<HTMLInputElement>) => {
        if (maxDigits) {
          const el = e.target;
          const raw = el.value;
          const trimmed = raw.trimStart();
          const withoutIntlPrefix = trimmed.startsWith('+91') ? trimmed.slice(3) : raw;
          const digits = withoutIntlPrefix.replace(/\D/g, '');
          if (digits.length > maxDigits || withoutIntlPrefix !== raw) {
            const clamped = digits.slice(0, maxDigits);
            el.value = clamped;
            const pos = clamped.length;
            el.setSelectionRange(pos, pos);
          }
        }
        onChange?.(e);
      },
      [maxDigits, onChange]
    );

    return (
      <TextField
        inputRef={ref}
        {...props}
        onChange={handleChange}
        inputProps={{
          ...inputProps,
          onBeforeInput: handleBeforeInput,
        }}
      />
    );
  }
);
