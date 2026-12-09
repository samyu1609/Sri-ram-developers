import React, { useState } from 'react';

interface MaskedInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> {
  value: string;
  onValueChange: (value: string) => void;
  mask: (value?: string) => string;
}

/**
 * Text input for sensitive IDs (Aadhaar / PAN).
 * While typing (focused) the full value is visible to the person entering it;
 * as soon as the field loses focus only the last 4 characters stay visible,
 * so anyone looking at the screen cannot read the full number.
 */
export const MaskedInput: React.FC<MaskedInputProps> = ({
  value,
  onValueChange,
  mask,
  onFocus,
  onBlur,
  ...rest
}) => {
  const [focused, setFocused] = useState(false);
  const display = focused ? value : mask(value);

  return (
    <input
      {...rest}
      type="text"
      autoComplete="off"
      value={display}
      readOnly={!focused && !!value ? false : rest.readOnly}
      onFocus={(e) => {
        setFocused(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        onBlur?.(e);
      }}
      onChange={(e) => onValueChange(e.target.value)}
    />
  );
};

export default MaskedInput;
