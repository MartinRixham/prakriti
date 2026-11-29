// The desktop's fonts as the CSS variables lib/style.css reads, which the
// page's root carries.
export const FONT_PROPERTIES = [
    '--font-family', '--font-size', '--font-weight', '--font-style',
    '--monospace-font-family', '--monospace-font-size',
];

const quote = (family) => `"${family.replace(/["\\]/g, '\\$&')}"`;

// The variables for `font` ({ families, size, weight, style }, as the
// launcher sends it) and `monospaceFont`: each one's value, or null to
// leave it to the stylesheet's default.
export function fontProperties(font, monospaceFont) {
    return {
        '--font-family': font?.families?.length ? font.families.map(quote).join(', ') : null,
        '--font-size': font?.size ?? null,
        '--font-weight': font?.weight == null ? null : String(font.weight),
        '--font-style': font?.style ?? null,
        '--monospace-font-family': monospaceFont?.families?.length ? monospaceFont.families.map(quote).join(', ') : null,
        '--monospace-font-size': monospaceFont?.size ?? null,
    };
}

// Sets each variable on `element`, or removes it where it is null.
export function applyFontProperties(element, properties) {
    for (const [name, value] of Object.entries(properties)) {
        if (value == null || value === '') element.style.removeProperty(name);
        else element.style.setProperty(name, value);
    }
}
