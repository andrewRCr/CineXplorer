import { Box, Field } from "@chakra-ui/react";
import { StyledInput } from "@/components/common";
import { useId } from "react";
import type { ReactNode, ChangeEvent, FocusEvent } from "react";

/**
 * FormField
 *
 * reusable form field with consistent styling for authentication forms.
 * wraps Field.Root, Field.Label, StyledInput, and Field.ErrorText with
 * the standard layout pattern (fixed height container, absolute error positioning).
 *
 * @example
 * ```tsx
 * <FormField
 *   name="email"
 *   label="Email address"
 *   type="email"
 *   value={formik.values.email}
 *   error={formik.errors.email}
 *   touched={formik.touched.email}
 *   onChange={(e) => {
 *     formik.handleChange(e);
 *     setError(""); // Clear error on typing
 *   }}
 *   onBlur={formik.handleBlur}
 *   autoFocus
 * />
 *
 * // With helper content (e.g., forgot password link)
 * <FormField
 *   name="password"
 *   label="Password"
 *   type="password"
 *   value={formik.values.password}
 *   error={formik.errors.password}
 *   touched={formik.touched.password}
 *   onChange={formik.handleChange}
 *   onBlur={formik.handleBlur}
 *   mt={3}
 * >
 *   <TextLink to="/forgot-password">Forgot password?</TextLink>
 * </FormField>
 * ```
 */

// a phone would otherwise capitalize or correct what has to be typed exactly
const accountNameHints = {
  autoCapitalize: "none",
  autoCorrect: "off",
  spellCheck: false,
} as const;

interface FormFieldProps {
  /** field name used by the form */
  name: string;
  /** label text displayed above the input */
  label: string;
  /** input type - defaults to "text" */
  type?: "text" | "email" | "password";
  /** current field value */
  value: string;
  /** validation error message (displayed when touched) */
  error?: string;
  /** whether the field has been touched/blurred */
  touched?: boolean;
  /** change handler */
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
  /** blur handler */
  onBlur?: (e: FocusEvent<HTMLInputElement>) => void;
  /** whether to auto-focus this field */
  autoFocus?: boolean;
  /** whether the field is required - defaults to true */
  required?: boolean;
  /** top margin for spacing between fields */
  mt?: number | string;
  /** minimum height for the field container - defaults to "80px" */
  minH?: string;
  /** placeholder text for the input */
  placeholder?: string;
  /** what the field holds, for a password manager. "username" and "email" also turn off a phone's typing help */
  autoComplete?: string;
  /** maximum character length */
  maxLength?: number;
  /** whether the field is disabled */
  disabled?: boolean;
  /** optional helper content rendered below the field (e.g., "Forgot password?" link) */
  children?: ReactNode;
}

export const FormField = ({
  name,
  label,
  type = "text",
  value,
  error,
  touched,
  onChange,
  onBlur,
  autoFocus,
  required = true,
  mt,
  minH = "80px",
  placeholder,
  autoComplete,
  maxLength,
  disabled,
  children,
}: FormFieldProps) => {
  const inputId = useId();
  const isInvalid = !!error && touched;

  return (
    <Box minH={minH} w="100%" mt={mt}>
      <Field.Root
        required={required}
        invalid={isInvalid}
        w="100%"
        position="relative"
      >
        <Field.Label
          htmlFor={inputId}
          fontSize="16px"
          fontWeight="medium"
          mb={2}
        >
          {label}
        </Field.Label>
        <StyledInput
          autoFocus={autoFocus}
          id={inputId}
          name={name}
          type={type}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          placeholder={placeholder}
          autoComplete={autoComplete}
          {...((autoComplete === "username" || autoComplete === "email") &&
            accountNameHints)}
          maxLength={maxLength}
          disabled={disabled}
        />
        <Field.ErrorText
          fontSize="14px"
          position="absolute"
          top="100%"
          left="0"
          right="0"
          mt="4px"
          color="destructive"
        >
          {error}
        </Field.ErrorText>
      </Field.Root>
      {children && (
        <Box w="100%" textAlign="right" mt={1}>
          {children}
        </Box>
      )}
    </Box>
  );
};
