// The frontend lib's widgets in a real web view: Datum binds them to the
// lib's templates, and the tests drive them as a user would, through DOM
// events, checking both the page and the widgets' state. The page is
// fixtures/widgets.html.

import Gtk from 'gi://Gtk?version=4.0';
import WebKit from 'gi://WebKit?version=6.0';

import { makeSettings } from '../../src/launcher/webview.js';
import { afterAll, assert, suite, test } from '../harness.js';
import { evaluate, fixture, loaded, settle, waitFor } from './helpers.js';

suite('integration/widgets');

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

test('every widget renders from its template', async () => {
    const view = await page();
    const counts = await evaluate(view, `Object.fromEntries([
        '.label.title-2', 'button.suggested-action.text-button', 'button.image-button',
        'button.toggle', '.check-button input[type=checkbox]', 'button.switch[role=switch]',
        'input.entry[type=text]', '.spin-button', 'input.scale[type=range]',
        '.progress-bar[role=progressbar]', '.spinner', '.drop-down select', '.boxed-list.card',
        '.action-row',
    ].map((s) => [s, document.querySelectorAll(s).length]))`);

    for (const [selector, count] of Object.entries(counts)) {
        assert.ok(count > 0, `nothing matches ${selector}`);
    }
});

test('clicking a check button\'s label ticks it', async () => {
    const view = await page();
    await run(view, `document.querySelector('.check-button .label').click()`);
    assert.ok(await evaluate(view, '__w.check.active'));
    await run(view, `__w.check.setActive(false)`);
    assert.ok(!await evaluate(view, `document.querySelector('.check-button input').checked`));
    assert.deepEqual(await evaluate(view, '__calls'), [['check', true], ['check', false]]);
});

test('a switch toggles when clicked, and moves its slider', async () => {
    const view = await page();
    const sw = `document.querySelector('.controls button.switch[aria-label=Switch]')`;
    await run(view, `${sw}.click()`);
    assert.equal(await evaluate(view, `${sw}.getAttribute('aria-checked')`), 'true');
    assert.deepEqual(await evaluate(view, '__calls'), [['switch', true]]);
    await waitFor(() => evaluate(view, `(() => {
        const slider = ${sw}.querySelector('.slider');
        ${finishTransitions('slider')}
        return getComputedStyle(slider).transform !== 'none';
    })()`), 'the slider to move');
    await run(view, `__w.switch.setActive(false)`);
});

test('a progress bar fills to its fraction', async () => {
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

test('a spinner hides when it stops', async () => {
    const view = await page();
    await run(view, `__w.spinner.spinning = false`);
    assert.equal(await evaluate(view, `getComputedStyle(document.querySelector('.spinner')).display`), 'none');
    await run(view, `__w.spinner.spinning = true`);
    assert.ok(await evaluate(view, `getComputedStyle(document.querySelector('.spinner')).display !== 'none'`));
});

test('clicking an action row toggles its switch, once', async () => {
    const view = await page();
    const sw = `document.querySelector('.action-row button.switch')`;
    await run(view, `document.querySelector('.action-row .title').click()`);
    assert.ok(await evaluate(view, '__w.rowSwitch.active'));
    assert.equal(await evaluate(view, `${sw}.getAttribute('aria-checked')`), 'true');
    await run(view, `${sw}.click()`);
    assert.ok(!await evaluate(view, '__w.rowSwitch.active'), 'a click on the switch toggles it just once');
});

test('an action row shows its subtitle only when it has one', async () => {
    const view = await page();
    const subtitles = `[...document.querySelectorAll('.action-row .subtitle')]`;
    assert.deepEqual(await evaluate(view, `${subtitles}.map((s) => [s.textContent, getComputedStyle(s).display !== 'none'])`),
        [['Connected', true], ['', false]]);
    assert.ok(await evaluate(view, `document.querySelectorAll('.action-row')[0].classList.contains('activatable')`));
    assert.ok(!await evaluate(view, `document.querySelectorAll('.action-row')[1].classList.contains('activatable')`));
});

test('rows pushed onto a list box appear on the page', async () => {
    const view = await page();
    await settle(view, `import('./lib/action-row.js').then(({ ActionRow }) =>
        __w.list.rows.push(new ActionRow('Added')))`);
    await waitFor(() => evaluate(view,
        `[...document.querySelectorAll('.action-row .title')].map((t) => t.textContent).includes('Added')`),
        'the new row');
    await run(view, `__w.list.rows.pop()`);
    assert.equal(await evaluate(view, `document.querySelectorAll('.boxed-list .action-row').length`), 2);
});

test('high contrast outlines entries and cards, and strengthens dimmed text', async () => {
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
    assert.equal(normal.entry, 'none');
    assert.equal(normal.dim, '55%');

    try {
        await run(view, `document.documentElement.classList.add('high-contrast')`);
        const high = await styles();
        assert.ok(high.entry.includes('inset'), `entry box-shadow: ${high.entry}`);
        assert.ok(high.card !== normal.card, `card box-shadow: ${high.card}`);
        assert.equal(high.dim, '90%');
        assert.ok(high.focus.includes('80%'), `focus ring: ${high.focus}`);
    }
    finally {
        await run(view, `document.documentElement.classList.remove('high-contrast')`);
    }
});

// ---- toasts ----------------------------------------------------------------

// Adds a toast from the page's script, and waits for it to render.
async function addToast(view, args) {
    await run(view, `__toast = __w.toasts.addToast(...${JSON.stringify(args)}, () => __calls.push(['undo']));`);
    await waitFor(() => evaluate(view, `!!document.querySelector('.toast button.image-button svg')`), 'the toast to render');
}

test('a toast shows its title and button at the bottom of the window', async () => {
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

    assert.deepEqual(toast, { title: 'Item deleted', button: 'Undo', close: 'Dismiss', live: 'status', gap: 24, centred: true });
    await run(view, '__toast.dismiss()');
});

test('clicking a toast\'s button runs it and takes the toast away', async () => {
    const view = await page();
    await addToast(view, ['Item deleted', 'Undo']);

    await run(view, `document.querySelector('.toast .text-button').click()`);
    await settle(view);

    assert.deepEqual(await evaluate(view, '__calls'), [['undo']]);
    assert.equal(await evaluate(view, `document.querySelectorAll('.toast').length`), 0);
});

test('a toast\'s close button takes it away, and the next one shows', async () => {
    const view = await page();
    await addToast(view, ['First', '']);
    await run(view, `__w.toasts.addToast('Second')`);

    await run(view, `document.querySelector('.toast .image-button').click()`);
    await waitFor(() => evaluate(view, `document.querySelector('.toast .title')?.textContent === 'Second'`), 'the next toast');

    assert.equal(await evaluate(view, `getComputedStyle(document.querySelector('.toast .text-button')).display`), 'none');
    await run(view, `__w.toasts.dismissAll()`);
});
