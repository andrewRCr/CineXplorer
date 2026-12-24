/** a length token's value in pixels, given in px or rem */
export function tokenPixels(name: string) {
    const style = getComputedStyle(document.documentElement);
    const value = style.getPropertyValue(name).trim();
    const size = parseFloat(value) || 0;
    return value.endsWith("rem") ? size * parseFloat(style.fontSize) : size;
}
