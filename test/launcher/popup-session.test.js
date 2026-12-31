import { PopupSession } from '../../src/launcher/popup-session.js';
import { fakePopover } from './fakes.js';

describe('launcher/popup-session', () => {
    function setupSession() {
        const events = [];
        const session = new PopupSession('menu',
            (value) => events.push(['activate', value]),
            () => events.push(['gone']));
        const host = fakePopover(session);
        session.start(host);
        return { session, host, events };
    }

    it('a popup shows once its page has its size', () => {
        const { session, host } = setupSession();
        expect(host.shown).toBeNull();
        session.pageMessage({ type: 'size', width: 200, height: 150 });
        expect(host.shown).toEqual({ width: 200, height: 150 });
        expect(session.shown()).toBeTruthy();
    });

    it('a popup shows only once', () => {
        const { session, host } = setupSession();
        session.pageMessage({ type: 'size', width: 200, height: 150 });
        session.pageMessage({ type: 'size', width: 500, height: 500 });
        expect(host.shown).toEqual({ width: 200, height: 150 });
    });

    it('activating hands the value on and closes the popup', () => {
        const { session, host, events } = setupSession();
        session.pageMessage({ type: 'size', width: 10, height: 10 });
        session.pageMessage({ type: 'activate', value: [1, 0] });
        expect(events).toEqual([['activate', [1, 0]], ['gone']]);
        expect(host.popdowns).toBe(1);
        expect(host.disposed).toBe(1);
        expect(session.gone()).toBeTruthy();
    });

    it('activating without a value gives null', () => {
        const { session, events } = setupSession();
        session.pageMessage({ type: 'activate' });
        expect(events[0]).toEqual(['activate', null]);
    });

    it('the page can close its popup', () => {
        const { session, host, events } = setupSession();
        session.pageMessage({ type: 'size', width: 10, height: 10 });
        session.pageMessage({ type: 'close' });
        expect(host.popdowns).toBe(1);
        expect(events).toEqual([['gone']]);
    });

    it('closing a popup that never showed needs no popdown', () => {
        const { session, host, events } = setupSession();
        session.close();
        expect(host.popdowns).toBe(0);
        expect(host.disposed).toBe(1);
        expect(events).toEqual([['gone']]);
    });

    it('GTK closing the popover ends the popup', () => {
        const { session, host, events } = setupSession();
        session.pageMessage({ type: 'size', width: 10, height: 10 });
        session.closed();     // a click outside
        expect(host.popdowns).toBe(0);
        expect(host.disposed).toBe(1);
        expect(events).toEqual([['gone']]);
    });

    it('a popup goes only once', () => {
        const { session, host, events } = setupSession();
        session.pageMessage({ type: 'size', width: 10, height: 10 });
        session.close();
        session.close();
        session.closed();
        session.pageMessage({ type: 'close' });
        expect(host.popdowns).toBe(1);
        expect(host.disposed).toBe(1);
        expect(events).toEqual([['gone']]);
    });

    it('a gone popup ignores its page', () => {
        const { session, host, events } = setupSession();
        session.close();
        session.pageMessage({ type: 'size', width: 10, height: 10 });
        session.pageMessage({ type: 'activate', value: 1 });
        expect(host.shown).toBeNull();
        expect(events).toEqual([['gone']]);
    });

    it('a popup ignores messages it does not understand', () => {
        const { session, host, events } = setupSession();
        for (const msg of [undefined, null, 'size', 42, [], {}, { type: 'explode' }]) {
            session.pageMessage(msg);
        }
        expect(host.shown).toBeNull();
        expect(events).toEqual([]);
        expect(session.gone()).toBeFalsy();
    });

    it('a popup closed before it has a host still goes', () => {
        const events = [];
        const session = new PopupSession('p', () => { }, () => events.push('gone'));
        session.close();
        expect(events).toEqual(['gone']);
    });
});
