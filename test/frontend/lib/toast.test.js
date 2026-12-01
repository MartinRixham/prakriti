import { assert, suite, test } from '../../harness.js';
import { Toast } from '../../../src/frontend/lib/toast.js';
import { ToastOverlay } from '../../../src/frontend/lib/toast-overlay.js';
import { FakeElement } from './fake-element.js';

suite('frontend/toast');

// Runs `fn` with setTimeout and clearTimeout replaced by timers that only
// fire when told to: `timers.pending()` lists the delays still waiting, and
// `timers.fire()` runs them all.
async function withTimers(fn) {
    const real = { setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout };
    const waiting = new Map();
    let next = 1;

    globalThis.setTimeout = (callback, delay) => {
        waiting.set(next, { callback, delay });
        return next++;
    };
    globalThis.clearTimeout = (id) => waiting.delete(id);

    const timers = {
        pending: () => [...waiting.values()].map((timer) => timer.delay),
        fire() {
            const due = [...waiting.values()];
            waiting.clear();
            for (const timer of due) timer.callback();
        },
    };

    try {
        await fn(timers);
    }
    finally {
        Object.assign(globalThis, real);
    }
}

test('A toast is shown at once, and goes when its time is up', () => withTimers((timers) => {
    const dismissed = [];
    const overlay = new ToastOverlay();
    const toast = overlay.addToast('Saved', '', () => { }, 3, 'normal', () => dismissed.push('Saved'));

    assert.deepEqual(overlay.shown, [toast]);
    assert.deepEqual(timers.pending(), [3000]);

    timers.fire();
    assert.deepEqual(overlay.shown, []);
    assert.deepEqual(dismissed, ['Saved']);
}));

test('A toast with no timeout stays until it is dismissed', () => withTimers((timers) => {
    const overlay = new ToastOverlay();
    const toast = overlay.addToast('Offline', '', () => { }, 0);

    assert.deepEqual(timers.pending(), []);

    toast.dismiss();
    assert.deepEqual(overlay.shown, []);
}));

test('Toasts wait their turn, one at a time', () => withTimers((timers) => {
    const overlay = new ToastOverlay();
    const first = overlay.addToast('First');
    const second = overlay.addToast('Second');

    assert.deepEqual(overlay.shown, [first]);

    timers.fire();
    assert.deepEqual(overlay.shown, [second]);
    assert.deepEqual(timers.pending(), [5000]);
}));

test('A high-priority toast goes first, and the one it replaces comes back after', () => withTimers(() => {
    const overlay = new ToastOverlay();
    const first = overlay.addToast('First');
    const urgent = overlay.addToast('Urgent', '', () => { }, 5, 'high');

    assert.deepEqual(overlay.shown, [urgent]);

    urgent.dismiss();
    assert.deepEqual(overlay.shown, [first]);
}));

test('Dismissing a waiting toast takes it out of the queue', () => withTimers(() => {
    const dismissed = [];
    const overlay = new ToastOverlay();
    const first = overlay.addToast('First');
    const second = overlay.addToast('Second', '', () => { }, 5, 'normal', () => dismissed.push('Second'));

    second.dismiss();
    first.dismiss();

    assert.deepEqual(overlay.shown, []);
    assert.deepEqual(dismissed, ['Second']);
}));

test('Restarting the toast on show starts its time over', () => withTimers((timers) => {
    const overlay = new ToastOverlay();
    const toast = overlay.addToast('Saved');

    toast.restart();

    assert.deepEqual(overlay.shown, [toast]);
    assert.deepEqual(timers.pending(), [5000]);
}));

test('Clicking the button runs its callback and dismisses the toast', () => withTimers(() => {
    const heard = [];
    const overlay = new ToastOverlay();
    const toast = overlay.addToast('Deleted', 'Undo', () => heard.push('undo'), 5, 'normal', () => heard.push('dismissed'));

    toast.button().click();

    assert.deepEqual(heard, ['undo', 'dismissed']);
    assert.deepEqual(overlay.shown, []);
}));

test('The close button dismisses the toast', () => withTimers(() => {
    const overlay = new ToastOverlay();
    const toast = overlay.addToast('Saved');

    toast.closeButton().click();

    assert.deepEqual(overlay.shown, []);
}));

test('The button shows only when the toast has a label for it', () => {
    const toast = new Toast(() => { }, () => { }, () => { }, 'Saved');

    assert.ok(!toast.button().visible());
    toast.buttonLabel = 'Open';
    assert.ok(toast.button().visible());
    assert.equal(toast.button().text(), 'Open');
    assert.equal(toast.titleText().text(), 'Saved');
});

test('The pointer over the toast, or the focus in it, holds its time', () => withTimers((timers) => {
    const overlay = new ToastOverlay();
    const toast = overlay.addToast('Saved');
    const element = new FakeElement();
    const events = toast.toast().events;


    events.mouseenter({}, element);
    events.focusin({}, element);
    assert.deepEqual(timers.pending(), []);

    events.mouseleave({}, element);
    assert.deepEqual(timers.pending(), [], 'the focus still holds it');

    events.focusout({ relatedTarget: null }, element);
    assert.deepEqual(timers.pending(), [5000]);
}));

test('dismissAll takes every toast away', () => withTimers(() => {
    const dismissed = [];
    const overlay = new ToastOverlay();
    for (const title of ['A', 'B', 'C']) {
        overlay.addToast(title, '', () => { }, 5, 'normal', () => dismissed.push(title));
    }
    overlay.dismissAll();

    assert.deepEqual(overlay.shown, []);
    assert.deepEqual(dismissed.sort(), ['A', 'B', 'C']);
}));
