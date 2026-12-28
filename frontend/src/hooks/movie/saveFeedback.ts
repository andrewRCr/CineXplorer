import type {
    OrderedMovieList,
    UserMovieDataPatchSchema,
    UserMovieDataSaveResponse,
    UserMovieState,
} from "@/services/userMovieDataService";

// in the order a notice names what else changed
const fields = [
    "user_watched",
    "user_on_watchlist",
    "user_next_up",
    "user_liked",
    "user_favorite",
    "user_rating",
] as const;

type Field = (typeof fields)[number];

const listNames = {
    next_up: "Next Up",
    favorites: "Favorites",
} satisfies Record<OrderedMovieList, string>;

const memberships = [
    {
        field: "user_next_up",
        name: listNames.next_up,
        removed: "Moved out of Next Up.",
    },
    {
        field: "user_favorite",
        name: listNames.favorites,
        removed: "Removed from Favorites.",
    },
    {
        field: "user_on_watchlist",
        name: "watchlist",
        removed: "Removed from watchlist.",
    },
] as const;

type Membership = (typeof memberships)[number];

const membershipTitle = (membership: Membership, record: UserMovieState) =>
    record[membership.field]
        ? `Added to ${membership.name}.`
        : membership.removed;

const changedFields = (before: UserMovieState, record: UserMovieState) =>
    fields.filter((field) => before[field] !== record[field]);

/** how long a notice with a button stays, in milliseconds; one without keeps its type's own time */
export const buttonNoticeDuration = 8000;

/** what a screen reader calls a notice's Undo, since several can show at once */
export const undoName = (title: string | undefined) =>
    title && `Undo, ${title}`;

const fullListTitle = (list: OrderedMovieList) => `${listNames[list]} is full.`;

/** the words for a further effect: of a save, and of a second press or an Undo that puts something back */
export const effectWords = {
    saved: {
        user_watched: { on: "marked watched" },
        user_on_watchlist: { off: "off your watchlist" },
        user_next_up: { off: "out of Next Up" },
        user_liked: { on: "liked", off: "like removed" },
        user_favorite: { off: "favorite removed" },
        user_rating: {},
    },
    restored: {
        user_watched: { on: "watched", off: "not watched" },
        user_on_watchlist: {
            on: "back on your watchlist",
            off: "off your watchlist",
        },
        user_next_up: { on: "back in Next Up", off: "out of Next Up" },
        user_liked: { on: "liked again", off: "like removed" },
        user_favorite: { on: "back in Favorites", off: "favorite removed" },
        user_rating: { on: "rating restored" },
    },
} satisfies Record<string, Record<Field, { on?: string; off?: string }>>;

/** one sentence naming these changes, leaving out the watchlist or Next Up where the other already says it */
function effectSentence(
    record: UserMovieState,
    effects: readonly Field[],
    words: Record<Field, { on?: string; off?: string }>,
) {
    const isRemoved = (field: Field) =>
        effects.includes(field) && !record[field];
    const removesBoth = isRemoved("user_liked") && isRemoved("user_favorite");
    const phrases = effects.flatMap((field) => {
        // a film in Next Up is always on the watchlist
        if (field === "user_on_watchlist" && record.user_next_up) return [];
        if (
            field === "user_next_up" &&
            !record.user_next_up &&
            !record.user_on_watchlist
        )
            return [];
        if (removesBoth && field === "user_favorite") return [];
        if (removesBoth && field === "user_liked")
            return ["like and favorite removed"];
        return words[field][record[field] ? "on" : "off"] ?? [];
    });
    const sentence = phrases.join(", ");
    return (
        sentence && `${sentence.charAt(0).toUpperCase()}${sentence.slice(1)}.`
    );
}

function saveTitle(
    record: UserMovieState,
    sent: UserMovieDataPatchSchema,
    membership: Membership | undefined,
) {
    if (membership) return membershipTitle(membership, record);
    if ("user_rating" in sent)
        return record.user_rating === null ? "Rating cleared." : "Rated.";
    if ("user_liked" in sent)
        return record.user_liked ? "Liked." : "Like removed.";
    return record.user_watched ? "Watched." : "Not watched.";
}

/** describe the confirmed change and capture the previous values for Undo */
export function saveFeedback(
    before: UserMovieState,
    record: UserMovieState,
    sent: UserMovieDataPatchSchema,
) {
    const changed = changedFields(before, record);
    const effects = changed.filter((field) => !(field in sent));
    const ruleChanged = (field: Field) => effects.includes(field);
    const removedNextUp = ruleChanged("user_next_up") && !record.user_next_up;
    const removedFavorite =
        ruleChanged("user_favorite") && !record.user_favorite;
    const clearedLike = ruleChanged("user_liked") && !record.user_liked;

    // no button says that adding to Next Up also puts the film on the watchlist
    const joinedWatchlist =
        ruleChanged("user_on_watchlist") && record.user_on_watchlist;
    const description =
        [
            joinedWatchlist && "Also on your watchlist.",
            effectSentence(record, effects, effectWords.saved),
        ]
            .filter(Boolean)
            .join(" ") || undefined;

    let undo: UserMovieDataPatchSchema = {};
    for (const field of changed) undo = { ...undo, [field]: before[field] };
    if (changed.includes("user_watched")) {
        // keep the watched rules from changing an otherwise unaffected companion
        undo.user_on_watchlist ??= record.user_on_watchlist;
        undo.user_liked ??= record.user_liked;
    }
    const membership = memberships.find(({ field }) => field in sent);
    return {
        title: saveTitle(record, sent, membership),
        description,
        shouldToast:
            membership !== undefined ||
            sent.user_rating === null ||
            ruleChanged("user_on_watchlist") ||
            removedNextUp ||
            removedFavorite ||
            clearedLike,
        undo: changed.length ? undo : undefined,
    };
}

/** an add to a full Next Up still puts the film on the watchlist, which is then all there is to undo */
export const fullNextUpFeedback = (record: UserMovieDataSaveResponse) => ({
    ...saveFeedback(record.before, record, { user_on_watchlist: true }),
    description: "Next Up is full.",
});

/** the notices for an add that a full list left without effect */
export const fullListNotices = {
    next_up: {
        title: "Next Up is full.",
        description: "Move a film out to make room.",
    },
    favorites: {
        title: "Favorites is full.",
        description: "Remove a film to make room.",
    },
} satisfies Record<OrderedMovieList, { title: string; description: string }>;

/** describe the restored fields and capture their values before the press */
export function reversalFeedback(
    record: UserMovieDataSaveResponse,
    sent: UserMovieDataPatchSchema,
) {
    const changed = changedFields(record.before, record);
    const restored = changed.filter((field) => !(field in sent));
    const blockedFavorite =
        sent.user_favorite === true &&
        record.full_lists.includes("favorites") &&
        !changed.includes("user_favorite");
    const description = [
        blockedFavorite && "Not added back.",
        effectSentence(record, restored, effectWords.restored),
        ...record.full_lists
            .filter((list) => !blockedFavorite || list !== "favorites")
            .map(fullListTitle),
    ]
        .filter(Boolean)
        .join(" ");

    let discard: UserMovieDataPatchSchema = {};
    for (const field of restored)
        discard = { ...discard, [field]: record.before[field] };
    if (discard.user_watched === true) {
        // let marking Watched take the film off the watchlist without a removal entry
        delete discard.user_on_watchlist;
    }

    const membership = memberships.find(({ field }) => field in sent);
    return {
        title: blockedFavorite
            ? fullListTitle("favorites")
            : saveTitle(record, sent, membership),
        description: description || undefined,
        shouldToast:
            membership !== undefined ||
            sent.user_rating === null ||
            restored.length > 0 ||
            record.full_lists.length > 0,
        discard: restored.length ? discard : undefined,
    };
}

/** confirm the memberships the Undo actually changed or could not restore */
export function undoFeedback(record: UserMovieDataSaveResponse) {
    const changed = changedFields(record.before, record);
    const membership = memberships.find(({ field }) => changed.includes(field));
    const others = changed.filter(
        (changedField) =>
            changedField !== membership?.field &&
            memberships.some(({ field }) => field === changedField),
    );
    const fullLists = record.full_lists.map(fullListTitle);
    const title = membership
        ? membershipTitle(membership, record)
        : fullLists.shift();
    if (!title) return;
    const description = [
        !membership && "Not added back.",
        effectSentence(record, others, effectWords.restored),
        ...fullLists,
    ].filter(Boolean);
    return {
        title,
        description: description.join(" ") || undefined,
    };
}
