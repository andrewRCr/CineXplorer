import { expect } from "vitest";

/** a loading status shows what stands in for its content, and not only its own box */
export function expectPlaceholders(status: HTMLElement) {
    expect(status).toBeVisible();
    const placeholders = Array.from(
        status.querySelectorAll(".chakra-skeleton"),
    );
    expect(placeholders.length).toBeGreaterThan(0);
    for (const placeholder of placeholders) expect(placeholder).toBeVisible();
}
