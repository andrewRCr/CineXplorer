export function urlNormalization(sourceKey: string) {
    return { replace: true, state: { normalizedFrom: sourceKey } };
}

export function normalizesLocation(state: unknown, sourceKey: string): boolean {
    return (
        typeof state === "object" &&
        state !== null &&
        "normalizedFrom" in state &&
        state.normalizedFrom === sourceKey
    );
}
