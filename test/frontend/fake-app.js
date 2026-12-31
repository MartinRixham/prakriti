// The `app` global the launcher gives a page, for the tests to look at what
// the frontend did with it. Import it for its effect.

globalThis.app = {
    win: {
        closed: false,
        close() { this.closed = true; },
    },
    actions: {
        activated: [],
        activate(name) { this.activated.push(name); },
    },
    notifications: {
        sent: [],
        send(id, notification) { this.sent.push([id, notification]); },
        withdraw() { },
    },
};
