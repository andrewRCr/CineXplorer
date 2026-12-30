import { Field, Flex } from "@chakra-ui/react";
import { StyledInput } from "@/components/common";
import { useId } from "react";
import type { ReactNode, ChangeEvent, FocusEvent } from "react";

/**
 * FormField
 *
 * reusable form field with consistent styling for authentication forms.
 * wraps Field.Root, Field.Label, StyledInput, and Field.ErrorText with
 * the standard layout pattern: a row under the input holds the error, then any helper content at its right.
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
  /** placeholder text for the input */
  placeholder?: string;
  /** what the field holds, for a password manager. "username" and "email" also turn off a phone's typing help. */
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
  placeholder,
  autoComplete,
  maxLength,
  disabled,
  children,
}: FormFieldProps) => {
  const inputId = useId();
  const errorId = `${inputId}error`;
  const isInvalid = !!error && touched;

  return (
    <Field.Root
      required={required}
      invalid={isInvalid}
      ids={{ errorText: errorId }}
      w="100%"
      gap={0}
      mt={mt}
      // the error's line reaches into the gap under the field, so an empty one leaves the form no looser
      mb={children ? undefined : "calc(-1 * min(14px, {spacing.3.5}))"}
    >
      <Field.Label htmlFor={inputId} fontSize="md" fontWeight="medium" mb="3.5">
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
        // the library adds this a moment after the error shows, too late for a field that takes focus with it
        aria-describedby={isInvalid ? errorId : undefined}
      />
      {/* one line of error always has its room, so showing one moves nothing; more lines, or helper content that no
          longer fits beside the error, move what follows down */}
      <Flex
        w="100%"
        minH="1rem"
        mt={1}
        wrap="wrap"
        align="flex-start"
        justify="flex-end"
        columnGap={3}
        rowGap={1}
      >
        <Field.ErrorText
          fontSize="sm"
          lineHeight="1rem"
          color="destructive"
          me="auto"
        >
          {error}
        </Field.ErrorText>
        {children}
      </Flex>
    </Field.Root>
  );
};
