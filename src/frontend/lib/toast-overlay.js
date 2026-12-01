import { loadTemplate } from './files.js';
import { Toast } from './toast.js';

export class ToastOverlay {

    shown = [];

    #queue = [];

    #timer = null;

    // What is holding the shown toast's time: 'hover', 'focus'.
    #holds = new Set();

    async onBind(element) {
        element.innerHTML = await loadTemplate("lib/html/toast-overlay.html");
    }

    // Makes a Toast from these arguments (title, buttonLabel,
    // onButtonClicked, timeout, priority, onDismissed), and shows it, or
    // queues it behind the one on show. Returns the toast.
    addToast(...args) {
        const toast = new Toast(this.#dismiss, this.#hold, this.restart, ...args);

        if (!this.shown.length) {
            this.#show(toast);
        }
        else if (toast.priority === 'high') {
            this.#queue.unshift(this.shown[0]);
            this.#show(toast);
        }
        else {
            this.#queue.push(toast);
        }

        return toast;
    }

    // Starts `toast`'s time over, if it is the one on show.
    restart = (toast) => {
        if (this.shown[0] === toast) {
            this.#startTimer();
        }
    };

    // Takes every toast away, as when the page they belong to goes.
    dismissAll() {
        for (const toast of [...this.#queue]) {
            this.#dismiss(toast);
        }

        if (this.shown.length) {
            this.#dismiss(this.shown[0]);
        }
    }

    // Takes `toast` away, and shows the next.
    #dismiss = (toast) => {
        if (this.shown[0] === toast) {
            this.#stopTimer();
            this.shown.splice(0, this.shown.length);
            toast.onDismissed();

            if (this.#queue.length) {
                this.#show(this.#queue.shift());
            }
        }
        else if (this.#queue.includes(toast)) {
            this.#queue.splice(this.#queue.indexOf(toast), 1);
            toast.onDismissed();
        }
    };

    #hold = (toast, reason, held) => {
        if (this.shown[0] === toast) {
            if (held) {
                this.#holds.add(reason);
                this.#stopTimer();
            }
            else if (this.#holds.delete(reason) && !this.#holds.size) {
                this.#startTimer();
            }
        }
    };

    #show(toast) {
        this.#holds.clear();
        this.shown.splice(0, this.shown.length, toast);
        this.#startTimer();
    }

    #startTimer() {
        this.#stopTimer();
        const toast = this.shown[0];

        if (toast?.timeout > 0 && !this.#holds.size) {
            this.#timer = setTimeout(() => {
                this.#timer = null;
                this.#dismiss(toast);
            }, toast.timeout * 1000);
        }
    }

    #stopTimer() {
        if (this.#timer !== null) {
            clearTimeout(this.#timer);
            this.#timer = null;
        }
    }
}
