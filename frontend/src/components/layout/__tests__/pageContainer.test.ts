import { expect, it } from "vitest";
import { defaultSystem } from "@/theme";
import { pageContainerProps } from "@/components/layout/pageContainer";

it("caps pages at a width the theme defines", () => {
    expect(defaultSystem.token(`sizes.${pageContainerProps.maxW}`)).toBe(
        "90rem",
    );
});
