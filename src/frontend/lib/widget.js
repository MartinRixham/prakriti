// Helpers the widgets share.

// Sets an element's tooltip and accessible name; an empty label removes both.
export function setLabel(element, label) {
    if (label) {
        element.title = label;
        element.setAttribute('aria-label', label);
    }
    else {
        element.removeAttribute?.('title');
        element.removeAttribute?.('aria-label');
    }
}

// Adds style classes, as gtk_widget_add_css_class() does.
export function addClasses(element, classes) {
    for (const name of classes) {
        element.classList.add(name);
    }
}

// Whether a click on `target`, inside `container`, landed on a control of
// its own (a button, entry, ...) rather than on the container itself.
export function onControl(target, container) {
    const control = target?.closest?.('button, input, select, textarea, a, [role="switch"]');
    return !!control && control !== container && container.contains(control);
}

export function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
}
