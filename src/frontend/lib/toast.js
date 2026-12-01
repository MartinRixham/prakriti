import { Binding } from './datum/Datum.js';
import { loadIcon, loadTemplate, localise as _ } from './files.js';
import { setLabel } from './widget.js';

export class Toast {

    title;

    buttonLabel;

    timeout;

    priority;

    onDismissed;

    #onButtonClicked;

    // The overlay's, which take the toast: `dismiss(toast)` takes it away,
    // `hold(toast, reason, held)` starts or stops holding its time, and
    // `restart(toast)` starts its time over.
    #dismissFromOverlay;

    #holdInOverlay;

    #restartInOverlay;

    constructor(
        dismiss = () => { },
        hold = () => { },
        restart = () => { },
        title = '',
        buttonLabel = '',
        onButtonClicked = () => { },
        timeout = 5,
        priority = 'normal',
        onDismissed = () => { }) {
        this.#dismissFromOverlay = dismiss;
        this.#holdInOverlay = hold;
        this.#restartInOverlay = restart;
        this.title = title;
        this.buttonLabel = buttonLabel;
        this.timeout = timeout;
        this.priority = priority;
        this.#onButtonClicked = onButtonClicked;
        this.onDismissed = onDismissed;
    }

    async onBind(element) {
        element.innerHTML = await loadTemplate("lib/html/toast.html");
    }

    // Takes the toast away, whether it is shown or still waiting.
    dismiss() {
        this.#dismissFromOverlay(this);
    }

    // Starts the shown toast's time over.
    restart() {
        this.#restartInOverlay(this);
    }

    // As a click on its button.
    activate() {
        this.#onButtonClicked();
        this.dismiss();
    }

    // While the pointer is over the toast, or the focus in it, its time
    // stands still.
    toast = new Binding({
        events: {
            mouseenter() { this.#holdInOverlay(this, 'hover', true); },
            mouseleave() { this.#holdInOverlay(this, 'hover', false); },
            focusin() { this.#holdInOverlay(this, 'focus', true); },
            focusout(event, element) {
                if (!element.contains?.(event.relatedTarget)) {
                    this.#holdInOverlay(this, 'focus', false);
                }
            },
        },
    });

    titleText = new Binding({
        text() { return this.title; },
    });

    button = new Binding({
        text() { return this.buttonLabel; },
        visible() { return !!this.buttonLabel; },
        click() { this.activate(); },
    });

    closeButton = new Binding({
        async init(element) {
            setLabel(element, _("Dismiss"));
            element.innerHTML = await loadIcon("ui/window-close-symbolic.svg");
        },
        click() { this.dismiss(); },
    });
}
