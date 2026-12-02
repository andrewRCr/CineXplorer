/**
 * shared utilities and components for movie grid implementations
 */

// constants and utilities
export {
    CARD_WIDTH,
    CARD_TEXT_HEIGHT,
    GAP,
    SKELETON_COUNT,
    placeholderMovie,
    calculateColumnCount,
} from "./gridConstants";

export {
    getScrollStorageKey,
    getSavedScrollPosition,
    getScrollKeys,
    cleanupOldScrollPositions,
    saveScrollPosition,
} from "./scrollStorage";

// UI components
export { GridErrorState } from "./GridErrorState";
export { GridEmptyState } from "./GridEmptyState";
export { GridSkeletonLoader } from "./GridSkeletonLoader";
