/**
 * shared component mocks for testing
 *
 * components that require specific context providers or have complex dependencies
 * can be mocked here for consistent test behavior across the test suite.
 *
 * **important:** due to Vitest's hoisting of `vi.mock()` calls, these helpers cannot be
 * imported and used directly with `vi.mock()`. instead, use inline factory functions.
 *
 * **use inline mocks for vi.mock():**
 * ```ts
 * vi.mock('@/components/common', () => ({
 *   ThemeSelector: () => <div data-testid="theme-selector">Theme Selector</div>
 * }));
 * ```
 *
 * **these helpers are available for:**
 * - manual mocks (vi.doMock)
 * - reference implementations (copy-paste into test files)
 * - documentation of standard mock patterns.
 */

/**
 * mock for ThemeSelector component
 * required because ThemeSelector uses useThemeSelect hook which needs ThemeSelectProvider context
 */
export const mockThemeSelector = () => ({
  ThemeSelector: () => <div data-testid="theme-selector">Theme Selector</div>,
});

/**
 * mock for ColorModeButton component
 * simplifies testing of components that include theme controls
 */
export const mockColorModeButton = () => ({
  ColorModeButton: () => (
    <button data-testid="color-mode-button">Color Mode</button>
  ),
});
