// createPopups (src/launcher/popup.js) with a real opener window, web views
// and popovers. The pages are in fixtures/.

import Gtk from 'gi://Gtk?version=4.0';
import WebKit from 'gi://WebKit?version=6.0';

import { createPopups } from '../../src/launcher/popup.js';
import { makeSettings } from '../../src/launcher/webview.js';
import { evaluate, fixture, loaded, popoversOf, waitFor } from './helpers.js';

describe('integration/popup', () => {
    const OPENER_URI = fixture('opener.html');

    const ANCHOR = { x: 10, y: 20, width: 30, height: 40 };

    let shared = null;

    // One opener window for every test, its page loaded and its events cleared.
    async function opener() {
        if (!shared) {
            const view = new WebKit.WebView({ settings: makeSettings() });
            const win = new Gtk.Window({ child: view, default_width: 400, default_height: 300 });
            const done = loaded(view);
            view.load_uri(OPENER_URI);
            win.present();
            await done;
            shared = { win, view, popups: createPopups(view) };
        }
        shared.popups.closeAll();
        await waitFor(() => popoversOf(shared.view).length === 0, 'the last test\'s popovers to go');
        await evaluate(shared.view, '__events.length = 0');
        return shared;
    }

    afterAll(async () => {
        if (!shared) return;
        shared.popups.closeAll();
        await waitFor(() => popoversOf(shared.view).length === 0, 'the popovers to go');
        shared.win.destroy();
    });

    function open(popups, id = 'p', data = { n: 1 }) {
        popups.handle({ type: 'open', id, page: 'popup.html', anchor: ANCHOR, data });
    }

    async function shownPopover(view) {
        return waitFor(() => popoversOf(view).find((popover) => popover.get_mapped()), 'a popover to show');
    }

    const events = (view) => evaluate(view, '__events');

    it('a popup shows below its anchor, at the size its page asks for', async () => {
        const { view, popups } = await opener();
        open(popups);
        const popover = await shownPopover(view);
        const popupView = popover.get_child();
        expect(popupView).toBeInstanceOf(WebKit.WebView);
        expect(popupView.get_uri()).toBe(fixture('popup.html'));
        expect(popupView.get_size_request()).toEqual([120, 80]);
        expect(popover.get_position()).toBe(Gtk.PositionType.BOTTOM);
        const [, rect] = popover.get_pointing_to();
        expect({ x: rect.x, y: rect.y, width: rect.width, height: rect.height }).toEqual(ANCHOR);
        expect(popover.has_css_class('web-popup')).toBeTruthy();
    });

    it('a popup has an arrow unless its opener asks for none', async () => {
        const { view, popups } = await opener();
        open(popups);
        expect((await shownPopover(view)).get_has_arrow()).toBe(true);

        popups.closeAll();
        await waitFor(() => popoversOf(view).length === 0, 'the popover to go');

        popups.handle({ type: 'open', id: 'p', page: 'popup.html', anchor: ANCHOR, arrow: false });
        expect((await shownPopover(view)).get_has_arrow()).toBe(false);
    });

    it('the popup page starts with its id and data', async () => {
        const { view, popups } = await opener();
        open(popups, 'menu', { sections: [['A', 'B']], dark: true });
        const popover = await shownPopover(view);
        expect(await evaluate(popover.get_child(), '__seen')).toEqual({ id: 'menu', data: { sections: [['A', 'B']], dark: true } });
    });

    it('popping it down from the GTK side closes it', async () => {
        const { view, popups } = await opener();
        open(popups);
        const popover = await shownPopover(view);
        popover.popdown();
        await waitFor(() => popoversOf(view).length === 0, 'the popover to go');
        expect(await events(view)).toEqual([{ id: 'p', type: 'closed' }]);
        expect(popups.open()).toEqual([]);
    });
});
