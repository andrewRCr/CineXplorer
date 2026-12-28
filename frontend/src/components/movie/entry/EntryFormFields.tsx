import { Controller, type UseFormReturn } from "react-hook-form";
import {
  Button,
  Checkbox,
  Field,
  HStack,
  Input,
  RatingGroup,
  Switch,
  Text,
  Textarea,
} from "@chakra-ui/react";
import { HalfStarRatingItem } from "@/components/movie/HalfStarRatingItem";
import { ratingTranslations } from "@/components/movie/ratingTranslations";
import { pressArea } from "@/theme/touch-target";
import type { FormValues } from "./entryFormValues";

/** the switch and the checkboxes take a press 36px down, since at small text the next field is nearer than 48px */
const togglePress = pressArea({ top: "18px", bottom: "18px" });

// Clear stops at the stars under it, and with no date at the switch's own press above it
const clearPress = {
  dated: pressArea({ bottom: "0px" }),
  undated: pressArea({
    top: "min(24px, {sizes.5} / 2 + {spacing.4} + {sizes.10} / 2 - 18px)",
    bottom: "0px",
  }),
};

/** the height of a number of lines of the review, with its box's own padding and border */
const reviewLines = (lines: number) => `calc(${lines}lh + {spacing.4} + 2px)`;

interface EntryFormFieldsProps {
  form: Pick<
    UseFormReturn<FormValues>,
    "control" | "register" | "getValues" | "setValue"
  >;
  values: FormValues;
  inert: boolean;
  today: string;
  dateValid: boolean;
  onRewatchChosen: () => void;
}
export function EntryFormFields({
  form: { control, register, getValues, setValue },
  values,
  inert,
  today,
  dateValid,
  onRewatchChosen,
}: EntryFormFieldsProps) {
  return (
    <>
      <Controller
        control={control}
        name="dateOn"
        render={({ field }) => (
          <Switch.Root
            checked={field.value}
            disabled={inert}
            onCheckedChange={({ checked }) => field.onChange(checked)}
            css={togglePress}
          >
            <Switch.HiddenInput
              role="switch"
              name={field.name}
              ref={field.ref}
              onBlur={field.onBlur}
            />
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
            <Switch.Label>Watched on</Switch.Label>
          </Switch.Root>
        )}
      />
      {values.dateOn && (
        <HStack align="end" wrap="wrap" rowGap="0">
          <Field.Root invalid={!dateValid} flex="1 1 9rem" minW="0">
            <Field.Label>Date watched</Field.Label>
            <Input
              type="date"
              max={today}
              disabled={inert}
              {...register("watchedOn", {
                validate: (value) =>
                  !getValues("dateOn") ||
                  (value.length === 10 && value <= today),
              })}
            />
          </Field.Root>
          <Controller
            control={control}
            name="rewatch"
            render={({ field }) => (
              <Checkbox.Root
                checked={field.value}
                disabled={inert}
                onCheckedChange={({ checked }) => {
                  onRewatchChosen();
                  field.onChange(checked === true);
                }}
                // as tall as the date's field, so the two share a center
                h="10"
                css={togglePress}
              >
                <Checkbox.HiddenInput
                  name={field.name}
                  ref={field.ref}
                  onBlur={field.onBlur}
                />
                <Checkbox.Control>
                  <Checkbox.Indicator />
                </Checkbox.Control>
                <Checkbox.Label>Rewatch</Checkbox.Label>
              </Checkbox.Root>
            )}
          />
        </HStack>
      )}
      {!dateValid && (
        <Text role="alert">
          Enter a date no later than today, or turn off Watched on.
        </Text>
      )}
      <Controller
        control={control}
        name="rating"
        render={({ field }) => (
          <RatingGroup.Root
            allowHalf
            count={5}
            translations={ratingTranslations}
            value={(field.value ?? 0) / 2}
            disabled={inert}
            onValueChange={({ value }) =>
              field.onChange(value > 0 ? value * 2 : null)
            }
            display="grid"
            gridTemplateColumns="auto 1fr"
            // the first line keeps room for Clear, so the stars stay in place when it comes and goes
            gridTemplateRows="minmax({sizes.10}, auto) auto"
            alignItems="center"
            columnGap="2"
          >
            <RatingGroup.Label>Rating</RatingGroup.Label>
            {/* each star is drawn 4px inside its place, so the row starts 4px out to bring the first to the labels */}
            <RatingGroup.Control
              gridRow="2"
              gridColumn="1 / -1"
              justifySelf="start"
              ms="-4px"
            >
              {[1, 2, 3, 4, 5].map((index) => (
                <HalfStarRatingItem
                  key={index}
                  index={index}
                  disabled={inert}
                  onPointerValue={(value) => {
                    if (!inert) field.onChange(value * 2);
                  }}
                  boxSize="48px"
                >
                  <RatingGroup.ItemIndicator boxSize="40px" />
                </HalfStarRatingItem>
              ))}
            </RatingGroup.Control>
            {/* Tab still reaches the stars before Clear, which is drawn above them */}
            {values.rating !== null && (
              <Button
                type="button"
                variant="ghost"
                disabled={inert}
                gridRow="1"
                gridColumn="2"
                justifySelf="start"
                css={values.dateOn ? clearPress.dated : clearPress.undated}
                onClick={() => setValue("rating", null, { shouldDirty: true })}
              >
                Clear
              </Button>
            )}
            <RatingGroup.HiddenInput name={field.name} />
          </RatingGroup.Root>
        )}
      />
      <Field.Root>
        <Field.Label>Review</Field.Label>
        <Textarea
          disabled={inert}
          maxLength={10000}
          fieldSizing="content"
          minH={reviewLines(4)}
          maxH={reviewLines(10)}
          {...register("review", { maxLength: 10000 })}
        />
        {values.review.length > 9000 && (
          <Field.HelperText>{values.review.length} / 10000</Field.HelperText>
        )}
      </Field.Root>
      <Controller
        control={control}
        name="liked"
        render={({ field }) => (
          <Checkbox.Root
            checked={field.value}
            disabled={inert}
            onCheckedChange={({ checked }) => field.onChange(checked === true)}
            css={togglePress}
          >
            <Checkbox.HiddenInput
              name={field.name}
              ref={field.ref}
              onBlur={field.onBlur}
            />
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Checkbox.Label>Liked</Checkbox.Label>
          </Checkbox.Root>
        )}
      />
    </>
  );
}
