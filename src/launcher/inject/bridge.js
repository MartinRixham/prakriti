(() => {
    const handler = window.webkit.messageHandlers.app;

    // The answer is a string of JSON, see onCall.
    const call = async (method, args = null) => JSON.parse(await handler.postMessage({ method, args }));

    const listeners = new Map();

    const strings = window.__appStrings ?? {};
    delete window.__appStrings;

    const lookup = (table = {}, msgid, context) => {
        const key = context == null ? msgid : `${context}\u0004${msgid}`;
        return Object.hasOwn(table, key) ? table[key] : msgid;
    };

    const on = (name, callback) => {
        if (!listeners.has(name)) {
            listeners.set(name, new Set());
        }

        listeners.get(name).add(callback);
        return () => listeners.get(name).delete(callback);
    };

    // The page's own actions, by name, run by their shortcuts.
    const actions = new Map();

    on('action', (detail) => actions.get(detail?.name)?.());

    // What the window asks before it closes, if anything, and whether it is
    // still waiting for an answer.
    let confirmClose = null;
    let confirming = false;

    on('confirm-close', async () => {
        if (!confirmClose || confirming) return;

        confirming = true;

        try {
            if (await confirmClose()) {
                await call('win.close', { confirmed: true });
            }
        }
        catch (e) {
            console.error(e);
        }
        finally {
            confirming = false;
        }
    });

    // What clicking each notification, and each of its buttons, runs, by
    // the notification's id.
    const notifications = new Map();

    on('notification', (detail) => {
        const clicked = notifications.get(detail?.id);
        if (clicked) {
            (detail.button < 0 ? clicked.onClicked : clicked.buttons[detail.button])?.();
        }
    });

    Object.defineProperty(window, '__appEmit', {
        value(name, detail) {
            for (const callback of listeners.get(name) ?? []) {
                try {
                    callback(detail);
                }
                catch (event) {
                    console.error(event);
                }
            }
        },
    });

    window.app = {
        api: {
            call: (name, ...args) => call('api.call', { name, args }),
            on,
        },
        win: {
            id: 'main',
            close: () => call('win.close'),
            // Has the window ask `callback` before it closes, however it is
            // closed, and stay open unless that gives true, or a promise of
            // it. Replaces any given before; null has it close unasked.
            confirmClose(callback) {
                confirmClose = callback;
                return call('win.confirmClose', { confirm: !!callback });
            },
            minimize: () => call('win.minimize'),
            zoom: () => call('win.zoom'),
            getState: () => call('win.getState'),
            onState: (callback) => on('window-state', callback),
            startDrag: () => call('win.startDrag'),
        },
        strings: {
            get: (msgid, context) => lookup(strings.app, msgid, context),   // the app's own
            gtk: (msgid) => lookup(strings.gtk, msgid),         // GTK's, for lib/
        },
        actions: {
            // win.<name>, run by any of `accels` ('<Control>f', 'F10', ...).
            add(name, accels, callback) {
                actions.set(name, callback);
                return call('actions.add', { name, accels });
            },
            // Any action by its full name: 'app.quit', 'window.close', 'win.<name>'.
            activate: (name) => call('actions.activate', { name }),
        },
        notifications: {
            // Shows notification `id`, replacing any shown with that id.
            // `priority` is 'low', 'normal', 'high' or 'urgent'; `icon` a
            // themed icon's name; `buttons` [{ label, onClicked }].
            // Clicking the notification brings the window back and runs
            // `onClicked`.
            send(id, { title, body, icon, priority, buttons = [], onClicked } = {}) {
                notifications.set(id, { onClicked, buttons: buttons.map((button) => button?.onClicked) });
                return call('notifications.send', {
                    id, title, body, icon, priority, buttons: buttons.map((button) => button?.label),
                });
            },
            withdraw(id) {
                notifications.delete(id);
                return call('notifications.withdraw', { id });
            },
        },
        dialogs: {
            // Shows an alert over the window, and gives the id of the response
            // chosen. `responses` are [{ id, label, appearance }], where
            // `appearance` is 'default', 'suggested' or 'destructive'. Enter
            // chooses `defaultResponse`, if any, and dismissing the alert
            // `closeResponse`, which is the first unless given.
            alert: ({ heading, body, responses, defaultResponse, closeResponse } = {}) =>
                call('dialogs.alert', { heading, body, responses, defaultResponse, closeResponse }),
        },
        files: {
            // Has `callback` open the files the app is given, as an array of
            // { uri, path, name }: dropped on the window, on the command line,
            // or from another app. Any given already come at once.
            onOpen(callback) {
                const off = on('open-files', callback);
                call('files.listen');
                return off;
            },
        },
        theme: {
            get: () => call('theme.get'),                       // { dark }
            on: (callback) => on('theme', (theme) => callback(theme.dark)),
        },
    };

    const DRAG_THRESHOLD = 8;

    let pressedAt = null;

    window.addEventListener('mousedown', (event) => {
        pressedAt = null;
        if (event.button !== 0 ||
            !event.target.closest('[data-app-drag]') ||
            event.target.closest('button, a, input, textarea, select, [contenteditable], [data-app-nodrag]')) {
            return;
        }

        if (event.detail === 2) {
            call('win.zoom');
        }
        else {
            pressedAt = { x: event.screenX, y: event.screenY };
        }
    });

    window.addEventListener('mousemove', (event) => {
        if (!pressedAt) {
            return;
        }

        if (!(event.buttons & 1)) {
            pressedAt = null;
            return;
        }

        if (Math.hypot(event.screenX - pressedAt.x, event.screenY - pressedAt.y) < DRAG_THRESHOLD) {
            return;
        }

        pressedAt = null;
        call('win.startDrag');
    });

    window.addEventListener('mouseup', () => {
        pressedAt = null;
    });
})();
