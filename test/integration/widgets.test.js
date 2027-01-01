// The frontend lib's widgets in a real web view: Datum binds them to the
// lib's templates, and the tests drive them as a user would, through DOM
// events, checking both the page and the widgets' state. The page is
// fixtures/widgets.html.

import Gtk from 'gi://Gtk?version=4.0';
import WebKit from 'gi://WebKit?version=6.0';

import { makeSettings } from '../../src/launcher/webview.js';
import { evaluate, fixture, loaded, settle, waitFor } from './helpers.js';

describe('integration/widgets', () => {
    let shared = null;

    // The page, once every widget has its template, and __calls cleared.
    async function page() {
        if (!shared) {
            const view = new WebKit.WebView({ settings: makeSettings() });
            const win = new Gtk.Window({ child: view, default_width: 640, default_height: 720 });
            const done = loaded(view);
            view.load_uri(fixture('widgets.html'));
            win.present();
            await done;
            await waitFor(() => evaluate(view, `!!document.querySelector('.boxed-list .action-row .switch')
                && !!document.querySelector('button.image-button .icon svg')
                && !!document.querySelector('.spin-button button svg')`), 'the widgets to render');
            shared = { win, view };
        }
        await evaluate(shared.view, '__calls.length = 0');
        return shared.view;
    }

    afterAll(() => {
        if (!shared) return;
        shared.view.terminate_web_process();
        shared.win.destroy();
        shared = null;
    });

    // JS that ends the transitions of what `element` is in the page. They advance
    // only as the view draws frames, which a busy headless mutter may not ask for.
    const finishTransitions = (element) =>
        `for (const animation of ${element}.getAnimations()) animation.finish();`;

    // Runs `js` in the page, then lets Datum's updates land.
    async function run(view, js) {
        await evaluate(view, `(() => { ${js} })()`);
    }

    it('every widget renders from its template', async () => {
        const view = await page();
        const counts = await evaluate(view, `Object.fromEntries([
            '.label.title-2', 'button.suggested-action.text-button', 'button.image-button',
            'button.toggle', '.check-button input[type=checkbox]', 'button.switch[role=switch]',
            'input.entry[type=text]', '.spin-button', 'input.scale[type=range]',
            '.progress-bar[role=progressbar]', '.spinner', '.drop-down select', '.boxed-list.card',
            '.action-row',
        ].map((s) => [s, document.querySelectorAll(s).length]))`);

        for (const [selector, count] of Object.entries(counts)) {
            expect(count > 0).withContext(`nothing matches ${selector}`).toBeTruthy();
        }
    });

    it('clicking a check button\'s label ticks it', async () => {
        const view = await page();
        await run(view, `document.querySelector('.check-button .label').click()`);
        expect(await evaluate(view, '__w.check.active')).toBeTruthy();
        await run(view, `__w.check.setActive(false)`);
        expect(await evaluate(view, `document.querySelector('.check-button input').checked`)).toBeFalsy();
        expect(await evaluate(view, '__calls')).toEqual([['check', true], ['check', false]]);
    });

    it('a switch toggles when clicked, and moves its slider', async () => {
        const view = await page();
        const sw = `document.querySelector('.controls button.switch[aria-label=Switch]')`;
        await run(view, `${sw}.click()`);
        expect(await evaluate(view, `${sw}.getAttribute('aria-checked')`)).toBe('true');
        expect(await evaluate(view, '__calls')).toEqual([['switch', true]]);
        await waitFor(() => evaluate(view, `(() => {
            const slider = ${sw}.querySelector('.slider');
            ${finishTransitions('slider')}
            return getComputedStyle(slider).transform !== 'none';
        })()`), 'the slider to move');
        await run(view, `__w.switch.setActive(false)`);
    });

    it('only text in entries and selectable labels can be selected', async () => {
        const view = await page();
        const styles = await evaluate(view, `(() => {
            const selectable = document.createElement('span');
            selectable.className = 'label selectable';
            const plain = document.createElement('h1');
            document.body.append(selectable, plain);
            const styleOf = (element) => {
                const style = getComputedStyle(element);
                return [style.webkitUserSelect, style.cursor];
            };
            const styles = {
                plain: styleOf(plain),
                label: styleOf(document.querySelector('.label.title-2')),
                selectable: styleOf(selectable),
                entry: styleOf(document.querySelector('input.entry')),
            };
            selectable.remove();
            plain.remove();
            return styles;
        })()`);

        expect(styles).toEqual({
            plain: ['none', 'default'],
            label: ['none', 'default'],
            selectable: ['text', 'text'],
            entry: ['text', 'text'],
        });
    });

    it('a progress bar fills to its fraction', async () => {
        const view = await page();
        const width = () => evaluate(view, `(() => {
            const trough = document.querySelector('.progress-bar .trough');
            const progress = trough.querySelector('.progress');
            ${finishTransitions('progress')}
            return Math.round(progress.getBoundingClientRect().width / trough.getBoundingClientRect().width * 100);
        })()`);
        await waitFor(async () => await width() === 40, 'the bar to show 40%');
        await run(view, `__w.progress.fraction = 0.9`);
        await waitFor(async () => await width() === 90, 'the bar to show 90%');
    });

    it('a spinner hides when it stops', async () => {
        const view = await page();
        await run(view, `__w.spinner.spinning = false`);
        expect(await evaluate(view, `getComputedStyle(document.querySelector('.spinner')).display`)).toBe('none');
        await run(view, `__w.spinner.spinning = true`);
        expect(await evaluate(view, `getComputedStyle(document.querySelector('.spinner')).display !== 'none'`)).toBeTruthy();
    });

    it('clicking an action row toggles its switch, once', async () => {
        const view = await page();
        const sw = `document.querySelector('.action-row button.switch')`;
        await run(view, `document.querySelector('.action-row .title').click()`);
        expect(await evaluate(view, '__w.rowSwitch.active')).toBeTruthy();
        expect(await evaluate(view, `${sw}.getAttribute('aria-checked')`)).toBe('true');
        await run(view, `${sw}.click()`);
        expect(await evaluate(view, '__w.rowSwitch.active')).withContext('a click on the switch toggles it just once').toBeFalsy();
    });

    it('an action row shows its subtitle only when it has one', async () => {
        const view = await page();
        const subtitles = `[...document.querySelectorAll('.action-row .subtitle')]`;
        expect(await evaluate(view, `${subtitles}.map((s) => [s.textContent, getComputedStyle(s).display !== 'none'])`)).toEqual([['Connected', true], ['', false]]);
        expect(await evaluate(view, `document.querySelectorAll('.action-row')[0].classList.contains('activatable')`)).toBeTruthy();
        expect(await evaluate(view, `document.querySelectorAll('.action-row')[1].classList.contains('activatable')`)).toBeFalsy();
    });

    it('rows pushed onto a list box appear on the page', async () => {
        const view = await page();
        await settle(view, `import('./lib/action-row.js').then(({ ActionRow }) =>
            __w.list.rows.push(new ActionRow('Added')))`);
        await waitFor(() => evaluate(view,
            `[...document.querySelectorAll('.action-row .title')].map((t) => t.textContent).includes('Added')`),
            'the new row');
        await run(view, `__w.list.rows.pop()`);
        expect(await evaluate(view, `document.querySelectorAll('.boxed-list .action-row').length`)).toBe(2);
    });

    it('high contrast outlines entries and cards, and strengthens dimmed text', async () => {
        const view = await page();
        const styles = () => evaluate(view, `(() => {
            const entry = getComputedStyle(document.querySelector('input.entry[type=text]'));
            const card = getComputedStyle(document.querySelector('.boxed-list.card'));
            const root = getComputedStyle(document.documentElement);
            return {
                entry: entry.boxShadow,
                card: card.boxShadow,
                dim: root.getPropertyValue('--dim-opacity').trim(),
                focus: root.getPropertyValue('--focus-ring').trim(),
            };
        })()`);

        const normal = await styles();
        expect(normal.entry).toBe('none');
        expect(normal.dim).toBe('55%');

        try {
            await run(view, `document.documentElement.classList.add('high-contrast')`);
            const high = await styles();
            expect(high.entry.includes('inset')).withContext(`entry box-shadow: ${high.entry}`).toBeTruthy();
            expect(high.card !== normal.card).withContext(`card box-shadow: ${high.card}`).toBeTruthy();
            expect(high.dim).toBe('90%');
            expect(high.focus.includes('80%')).withContext(`focus ring: ${high.focus}`).toBeTruthy();
        }
        finally {
            await run(view, `document.documentElement.classList.remove('high-contrast')`);
        }
    });

    it('the accent, danger and success colours are darker in light and lighter in dark', async () => {
        const view = await page();
        // Each one's lightness, or null if it is not a colour.
        const lightness = (scheme) => evaluate(view, `(() => {
            const element = document.createElement('span');
            element.style.colorScheme = '${scheme}';
            document.body.append(element);
            const found = ['--accent', '--danger', '--success'].map((name) => {
                element.style.backgroundColor = 'oklab(from var(' + name + ') l a b)';
                const match = getComputedStyle(element).backgroundColor.match(/^oklab\\(([\\d.]+)/);
                return match && Number(match[1]);
            });
            element.remove();
            return found;
        })()`);

        for (const l of await lightness('light')) {
            expect(l !== null && l > 0 && l <= 0.501).withContext(`lightness in light: ${l}`).toBeTruthy();
        }

        for (const l of await lightness('dark')) {
            expect(l !== null && l >= 0.849).withContext(`lightness in dark: ${l}`).toBeTruthy();
        }
    });

    // ---- scrolling -------------------------------------------------------------

    // Puts a textarea with 100 lines on the page, at its end, and a listener for
    // scrolling; `js` has both the element and wheel(deltaY) to scroll it with.
    async function scrolled(view, js) {
        await settle(view, `import('./lib/overshoot.js').then(({ watchOvershoot }) => {
            if (!window.__watching) watchOvershoot();
            window.__watching = true;
            document.querySelector('#scrolled')?.remove();
            const element = document.createElement('textarea');
            element.id = 'scrolled';
            element.style.cssText = 'position: fixed; inset: 50px auto auto 20px; width: 300px; height: 200px;'
                + 'box-sizing: border-box; border: 2px solid; overflow: auto';
            element.value = 'line\\n'.repeat(100);
            document.body.append(element);
            element.scrollTop = element.scrollHeight;
            const wheel = (deltaY) => element.dispatchEvent(
                new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true }));
            ${js}
        })`);
    }

    const glow = (view) => evaluate(view, `(() => {
        const element = document.querySelector('.overshoot');
        if (!element?.className) return null;
        const { left, top, right, bottom } = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        // WebKit lays out in 64ths of a pixel.
        return {
            edge: element.classList[1],
            left: Math.round(left), top: Math.round(top), right: Math.round(right), bottom: Math.round(bottom),
            drawn: style.backgroundImage.split('radial-gradient').length - 1,
            events: style.pointerEvents,
        };
    })()`);

    it('glows at the end of what is scrolled past it, and then stops', async () => {
        const view = await page();
        await scrolled(view, 'wheel(60);');

        const shown = await waitFor(() => glow(view), 'the glow');
        expect(shown.edge).toBe('bottom');
        expect([shown.left, shown.right, shown.bottom]).toEqual([22, 318, 248]);
        expect(shown.bottom - shown.top > 0 && shown.bottom - shown.top <= 60).toBe(true);
        expect(shown.drawn).toBe(2);
        expect(shown.events).toBe('none');

        await waitFor(() => evaluate(view, `!document.querySelector('.overshoot')`), 'the glow to go');
    });

    it('glows at the top too, but not where there is more to scroll', async () => {
        const view = await page();
        await scrolled(view, 'wheel(-10);');
        expect(await evaluate(view, `!!document.querySelector('.overshoot')`)).toBe(false);

        await scrolled(view, 'element.scrollTop = 0; wheel(-60);');
        const shown = await waitFor(() => glow(view), 'the glow');
        expect([shown.edge, shown.top]).toEqual(['top', 52]);
        await run(view, `document.querySelector('#scrolled').remove()`);
        await waitFor(() => evaluate(view, `!document.querySelector('.overshoot')`), 'the glow to go');
    });

    it('glows when scrolling runs on into the end', async () => {
        const view = await page();
        await scrolled(view, `
            const end = element.scrollTop;
            const start = () => {
                element.scrollTop = end - 200;
                wheel(1);
                requestAnimationFrame(step);
            };
            const step = () => {
                element.scrollTop += 20;
                if (element.scrollTop < end) requestAnimationFrame(step);
                else setTimeout(again, 200);
            };
            // A frame held up for long enough looks like the end of the scrolling.
            const again = () => {
                if (element.isConnected && !document.querySelector('.overshoot')) start();
            };
            start();`);

        expect((await waitFor(() => glow(view), 'the glow')).edge).toBe('bottom');
        await run(view, `document.querySelector('#scrolled').remove()`);
    });

    // ---- toasts ----------------------------------------------------------------

    // Adds a toast from the page's script, and waits for it to render.
    async function addToast(view, args) {
        await run(view, `__toast = __w.toasts.addToast(...${JSON.stringify(args)}, () => __calls.push(['undo']));`);
        await waitFor(() => evaluate(view, `!!document.querySelector('.toast button.image-button svg')`), 'the toast to render');
    }

    it('a toast shows its title and button at the bottom of the window', async () => {
        const view = await page();
        await addToast(view, ['Item deleted', 'Undo']);

        const toast = await evaluate(view, `(() => {
            const toast = document.querySelector('.toast');
            // Where it ends up, once it has risen into place.
            for (const animation of toast.getAnimations()) animation.finish();
            const rect = toast.getBoundingClientRect();
            return {
                title: toast.querySelector('.title').textContent,
                button: toast.querySelector('.text-button').textContent,
                close: toast.querySelector('.image-button').getAttribute('aria-label'),
                live: toast.closest('[aria-live]')?.getAttribute('role'),
                gap: Math.round(innerHeight - rect.bottom),
                centred: Math.abs((rect.left + rect.right) / 2 - innerWidth / 2) < 2,
            };
        })()`);

        expect(toast).toEqual({ title: 'Item deleted', button: 'Undo', close: 'Dismiss', live: 'status', gap: 24, centred: true });
        await run(view, '__toast.dismiss()');
    });

    it('clicking a toast\'s button runs it and takes the toast away', async () => {
        const view = await page();
        await addToast(view, ['Item deleted', 'Undo']);

        await run(view, `document.querySelector('.toast .text-button').click()`);
        await settle(view);

        expect(await evaluate(view, '__calls')).toEqual([['undo']]);
        expect(await evaluate(view, `document.querySelectorAll('.toast').length`)).toBe(0);
    });

    it('a toast\'s close button takes it away, and the next one shows', async () => {
        const view = await page();
        await addToast(view, ['First', '']);
        await run(view, `__w.toasts.addToast('Second')`);

        await run(view, `document.querySelector('.toast .image-button').click()`);
        await waitFor(() => evaluate(view, `document.querySelector('.toast .title')?.textContent === 'Second'`), 'the next toast');

        expect(await evaluate(view, `getComputedStyle(document.querySelector('.toast .text-button')).display`)).toBe('none');
        await run(view, `__w.toasts.dismissAll()`);
    });
});
