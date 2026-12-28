import { memo, useEffect, useState } from 'react';
import type { CSSProperties, FocusEvent } from 'react';

import { styles } from '@actual-app/components/styles';
import { theme } from '@actual-app/components/theme';
import * as Platform from '@actual-app/core/shared/platform';

import { useFeatureFlag } from '#hooks/useFeatureFlag';

import { CalculatorAmountInput } from './CalculatorAmountInput';
import type { CalculatorAmountInputProps } from './CalculatorAmountInput';
import { FocusableAmountInput } from './FocusableAmountInput';

const plainTextStyle = {
  color: theme.pageText,
  fontSize: 48,
  fontWeight: 700,
  lineHeight: 1.2,
} satisfies CSSProperties;

export type AmountInputProps = Omit<CalculatorAmountInputProps, 'onFocus'> & {
  disableNativeAutoFocusOnIOS?: boolean;
  /**
   * Shows a large amount without a box, color or sign button, for a form that
   * has its own control for the sign.
   */
  isPlain?: boolean;
  onFocus?: (event?: FocusEvent<HTMLInputElement>) => void;
};

export const AmountInput = memo(function AmountInput({
  autoFocus = false,
  disableNativeAutoFocusOnIOS = false,
  disabled,
  inputRef,
  isPlain = false,
  negate = false,
  onBlur,
  onChange,
  onEnter,
  onFocus,
  value,
  variant = 'normal',
  ...props
}: AmountInputProps) {
  const mobileCalculatorEnabled = useFeatureFlag('mobileCalculator');
  const fallbackAutoFocus =
    autoFocus && !(disableNativeAutoFocusOnIOS && Platform.isIOSAgent);
  const [focused, setFocused] = useState(fallbackAutoFocus);

  useEffect(() => {
    if (fallbackAutoFocus) {
      setFocused(true);
    }
  }, [fallbackAutoFocus]);

  if (mobileCalculatorEnabled) {
    return (
      <CalculatorAmountInput
        {...props}
        autoFocus={autoFocus}
        autoFocusIndirect={disableNativeAutoFocusOnIOS}
        disabled={disabled}
        inputRef={inputRef}
        negate={negate}
        onBlur={onBlur}
        onChange={onChange}
        onEnter={onEnter}
        onFocus={onFocus}
        style={isPlain ? { ...props.style, ...plainTextStyle } : props.style}
        value={value}
        variant={variant}
      />
    );
  }

  return (
    <FocusableAmountInput
      {...props}
      disabled={disabled}
      focused={focused}
      inputRef={inputRef}
      onBlur={event => {
        setFocused(false);
        onBlur?.(event);
      }}
      onEnter={() => onEnter?.()}
      onFocus={event => {
        setFocused(true);
        onFocus?.(event);
      }}
      onUpdateAmount={onChange}
      sign={value === 0 ? undefined : value < 0 ? '-' : '+'}
      focusedStyle={
        variant === 'large'
          ? {
              width: 'auto',
              padding: '5px',
              paddingLeft: '20px',
              paddingRight: '20px',
              minWidth: '100%',
            }
          : undefined
      }
      hideSignButton={isPlain}
      style={
        isPlain
          ? {
              ...props.style,
              borderWidth: 0,
              borderBottom: `2px solid ${focused ? theme.formInputBorderSelected : 'transparent'}`,
              borderRadius: 0,
              backgroundColor: 'transparent',
            }
          : props.style
      }
      textStyle={
        variant === 'large'
          ? {
              ...styles.veryLargeText,
              textAlign: 'center',
              ...(isPlain && plainTextStyle),
            }
          : undefined
      }
      value={value}
      zeroSign={negate ? '-' : '+'}
    />
  );
});
