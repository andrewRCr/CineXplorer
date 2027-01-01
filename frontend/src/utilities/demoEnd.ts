/**
 * the day a demo ends, as its visitor is told: a weekday in their own time zone, or "later today" on that day and after
 * it, when the nightly job that deletes demos has missed a run. a demo lasts two days at most, so a weekday is enough.
 */
export function demoEndDay(endsAt: string, now = new Date()): string {
    const end = new Date(endsAt);
    if (end <= now || end.toDateString() === now.toDateString())
        return "later today";
    return end.toLocaleDateString("en-US", { weekday: "long" });
}
