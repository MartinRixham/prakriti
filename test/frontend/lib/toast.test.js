import { Toast } from '../../../src/frontend/lib/toast.js';
import { ToastOverlay } from '../../../src/frontend/lib/toast-overlay.js';
import { FakeElement } from './fake-element.js';

describe('frontend/lib/toast', () => {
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

    it('A toast is shown at once, and goes when its time is up', () => withTimers((timers) => {
        const dismissed = [];
        const overlay = new ToastOverlay();
        const toast = overlay.addToast('Saved', '', () => { }, 3, 'normal', () => dismissed.push('Saved'));

        expect(overlay.shown).toEqual([toast]);
        expect(timers.pending()).toEqual([3000]);

        timers.fire();
        expect(overlay.shown).toEqual([]);
        expect(dismissed).toEqual(['Saved']);
    }));

    it('A toast with no timeout stays until it is dismissed', () => withTimers((timers) => {
        const overlay = new ToastOverlay();
        const toast = overlay.addToast('Offline', '', () => { }, 0);

        expect(timers.pending()).toEqual([]);

        toast.dismiss();
        expect(overlay.shown).toEqual([]);
    }));

    it('Toasts wait their turn, one at a time', () => withTimers((timers) => {
        const overlay = new ToastOverlay();
        const first = overlay.addToast('First');
        const second = overlay.addToast('Second');

        expect(overlay.shown).toEqual([first]);

        timers.fire();
        expect(overlay.shown).toEqual([second]);
        expect(timers.pending()).toEqual([5000]);
    }));

    it('A high-priority toast goes first, and the one it replaces comes back after', () => withTimers(() => {
        const overlay = new ToastOverlay();
        const first = overlay.addToast('First');
        const urgent = overlay.addToast('Urgent', '', () => { }, 5, 'high');

        expect(overlay.shown).toEqual([urgent]);

        urgent.dismiss();
        expect(overlay.shown).toEqual([first]);
    }));

    it('Dismissing a waiting toast takes it out of the queue', () => withTimers(() => {
        const dismissed = [];
        const overlay = new ToastOverlay();
        const first = overlay.addToast('First');
        const second = overlay.addToast('Second', '', () => { }, 5, 'normal', () => dismissed.push('Second'));

        second.dismiss();
        first.dismiss();

        expect(overlay.shown).toEqual([]);
        expect(dismissed).toEqual(['Second']);
    }));

    it('Restarting the toast on show starts its time over', () => withTimers((timers) => {
        const overlay = new ToastOverlay();
        const toast = overlay.addToast('Saved');

        toast.restart();

        expect(overlay.shown).toEqual([toast]);
        expect(timers.pending()).toEqual([5000]);
    }));

    it('Clicking the button runs its callback and dismisses the toast', () => withTimers(() => {
        const heard = [];
        const overlay = new ToastOverlay();
        const toast = overlay.addToast('Deleted', 'Undo', () => heard.push('undo'), 5, 'normal', () => heard.push('dismissed'));

        toast.button().click();

        expect(heard).toEqual(['undo', 'dismissed']);
        expect(overlay.shown).toEqual([]);
    }));

    it('The close button dismisses the toast', () => withTimers(() => {
        const overlay = new ToastOverlay();
        const toast = overlay.addToast('Saved');

        toast.closeButton().click();

        expect(overlay.shown).toEqual([]);
    }));

    it('The button shows only when the toast has a label for it', () => {
        const toast = new Toast(() => { }, () => { }, () => { }, 'Saved');

        expect(toast.button().visible()).toBeFalsy();
        toast.buttonLabel = 'Open';
        expect(toast.button().visible()).toBeTruthy();
        expect(toast.button().text()).toBe('Open');
        expect(toast.titleText().text()).toBe('Saved');
    });

    it('The pointer over the toast, or the focus in it, holds its time', () => withTimers((timers) => {
        const overlay = new ToastOverlay();
        const toast = overlay.addToast('Saved');
        const element = new FakeElement();
        const events = toast.toast().events;


        events.mouseenter({}, element);
        events.focusin({}, element);
        expect(timers.pending()).toEqual([]);

        events.mouseleave({}, element);
        expect(timers.pending()).withContext('the focus still holds it').toEqual([]);

        events.focusout({ relatedTarget: null }, element);
        expect(timers.pending()).toEqual([5000]);
    }));

    it('dismissAll takes every toast away', () => withTimers(() => {
        const dismissed = [];
        const overlay = new ToastOverlay();
        for (const title of ['A', 'B', 'C']) {
            overlay.addToast(title, '', () => { }, 5, 'normal', () => dismissed.push(title));
        }
        overlay.dismissAll();

        expect(overlay.shown).toEqual([]);
        expect(dismissed.sort()).toEqual(['A', 'B', 'C']);
    }));
});
