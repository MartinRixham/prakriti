import Gio from 'gi://Gio';

import { assert, suite, test } from '../harness.js';
import { Page } from '../page.js';
import { stringsScript } from '../../src/launcher/strings.js';

suite('launcher/bridge');

const BRIDGE = new TextDecoder().decode(
    Gio.File.new_for_uri(import.meta.url).get_parent().resolve_relative_path('../../src/launcher/inject/bridge.js')
        .load_contents(null)[1]);

// `before` runs first, as the launcher's strings script does.
function loadBridge(reply = '(msg) => Promise.resolve(`reply:${msg.method}`)', before = '') {
    const page = new Page(`
        globalThis.__posted = [];
        globalThis.__reply = ${reply};
        window.webkit = {
            messageHandlers: {
                app: {
                    postMessage(msg) {
                        __posted.push(JSON.parse(JSON.stringify(msg)));
                        return __reply(msg);
                    },
                },
            },
        };

        // A mousedown on an element: \`within\` lists what target.closest()
        // finds, by what it is asked for ('drag' for [data-app-drag],
        // 'control' for the interactive elements and [data-app-nodrag]).
        globalThis.__mousedown = (within = [], detail = 1, button = 0, x = 100, y = 10) => {
            const target = {
                closest(selector) {
                    if (selector === '[data-app-drag]') return within.includes('drag') ? {} : null;
                    if (selector.includes('button') && selector.includes('[data-app-nodrag]')) {
                        return within.includes('control') ? {} : null;
                    }
                    throw new Error('Unexpected selector: ' + selector);
                },
            };
            for (const fn of __listeners.mousedown ?? []) fn({ button, detail, target, screenX: x, screenY: y });
        };

        // The pointer moving to (x, y), with the primary button held or not.
        globalThis.__mousemove = (x, y, held = true) => {
            for (const fn of __listeners.mousemove ?? []) fn({ screenX: x, screenY: y, buttons: held ? 1 : 0 });
        };

        globalThis.__mouseup = () => {
            for (const fn of __listeners.mouseup ?? []) fn({ button: 0 });
        };

        // What listeners hear, by name.
        globalThis.__heard = [];
    `);
    if (before) page.run(before);
    page.run(BRIDGE);
    return {
        page,
        posted() { return page.get('__posted'); },
        heard() { return page.get('__heard'); },
        emit: (name, detail) => page.run(`__appEmit(${JSON.stringify(name)}, ${JSON.stringify(detail)})`),
        mousedown: (...args) => page.run(`__mousedown(...${JSON.stringify(args)})`),
        mousemove: (...args) => page.run(`__mousemove(...${JSON.stringify(args)})`),
        mouseup: () => page.run('__mouseup()'),
    };
}

// ---- calls -----------------------------------------------------------------

test('app.api.call posts the name and args', () => {
    const bridge = loadBridge();
    const result = bridge.page.settle("app.api.call('icon', 'a.svg', 16)");
    assert.deepEqual(bridge.posted(), [{ method: 'api.call', args: { name: 'icon', args: ['a.svg', 16] } }]);
    assert.deepEqual(result, { value: 'reply:api.call' });
});

test('app.api.call sends empty args when given none', () => {
    const bridge = loadBridge();
    bridge.page.run("app.api.call('ping')");
    assert.deepEqual(bridge.posted(), [{ method: 'api.call', args: { name: 'ping', args: [] } }]);
});

test('app.api.call hands back the launcher\'s rejection', () => {
    const bridge = loadBridge('() => Promise.reject(new Error("No such api: x"))');
    assert.deepEqual(bridge.page.settle("app.api.call('x')"), { error: 'No such api: x' });
});

test('app.win calls post their methods with null args', () => {
    const bridge = loadBridge();
    bridge.page.run(`
        app.win.close();
        app.win.minimize();
        app.win.zoom();
        app.win.getState();
        app.win.startDrag();
        app.theme.get();
    `);
    const posted = bridge.posted();
    assert.deepEqual(posted.map((m) => m.method),
        ['win.close', 'win.minimize', 'win.zoom', 'win.getState', 'win.startDrag', 'theme.get']);
    assert.ok(posted.every((m) => m.args === null));
});

test('app.actions.add posts the name and shortcuts', () => {
    const bridge = loadBridge();
    bridge.page.run("app.actions.add('find', ['<Control>f'], () => {});");
    assert.deepEqual(bridge.posted(), [{ method: 'actions.add', args: { name: 'find', accels: ['<Control>f'] } }]);
});

test('app.actions.activate posts the full name', () => {
    const bridge = loadBridge();
    bridge.page.run("app.actions.activate('app.quit');");
    assert.deepEqual(bridge.posted(), [{ method: 'actions.activate', args: { name: 'app.quit' } }]);
});

test('an action\'s callback runs when the launcher says it ran, and no other\'s', () => {
    const bridge = loadBridge();
    bridge.page.run(`
        app.actions.add('find', [], () => __heard.push('find'));
        app.actions.add('save', [], () => __heard.push('save'));
    `);
    bridge.emit('action', { name: 'find' });
    bridge.emit('action', { name: 'other' });
    bridge.emit('action', null);
    assert.deepEqual(bridge.heard(), ['find']);
});

test('adding an action again replaces its callback', () => {
    const bridge = loadBridge();
    bridge.page.run(`
        app.actions.add('find', [], () => __heard.push('old'));
        app.actions.add('find', [], () => __heard.push('new'));
    `);
    bridge.emit('action', { name: 'find' });
    assert.deepEqual(bridge.heard(), ['new']);
});

test('app.win methods work unbound, as the menu passes them', () => {
    const bridge = loadBridge();
    bridge.page.run('const { close } = app.win; close();');
    assert.deepEqual(bridge.posted(), [{ method: 'win.close', args: null }]);
});

test('app.win.id is main', () => {
    assert.equal(loadBridge().page.get('app.win.id'), 'main');
});

test('app.win.getState resolves with the launcher\'s reply', () => {
    const bridge = loadBridge('() => Promise.resolve({ win: "main", maximized: true })');
    assert.deepEqual(bridge.page.settle('app.win.getState()'), { value: { win: 'main', maximized: true } });
});

// ---- events ----------------------------------------------------------------

test('app.win.onState hears window-state', () => {
    const bridge = loadBridge();
    bridge.page.run('app.win.onState((s) => __heard.push(s));');
    bridge.emit('window-state', { maximized: true });
    assert.deepEqual(bridge.heard(), [{ maximized: true }]);
});

test('app.theme.on hears the dark setting alone', () => {
    const bridge = loadBridge();
    bridge.page.run('app.theme.on((dark) => __heard.push(dark));');
    bridge.emit('theme', { dark: true });
    bridge.emit('theme', { dark: false });
    assert.deepEqual(bridge.heard(), [true, false]);
});

test('app.api.on hears any named event', () => {
    const bridge = loadBridge();
    bridge.page.run("app.api.on('custom', (d) => __heard.push(d));");
    bridge.emit('custom', 1);
    bridge.emit('other', 2);
    assert.deepEqual(bridge.heard(), [1]);
});

test('listeners stop when unsubscribed', () => {
    const bridge = loadBridge();
    bridge.page.run('globalThis.__off = app.win.onState((s) => __heard.push(s));');
    bridge.emit('window-state', 1);
    bridge.page.run('__off();');
    bridge.emit('window-state', 2);
    assert.deepEqual(bridge.heard(), [1]);
});

test('every listener hears the event', () => {
    const bridge = loadBridge();
    bridge.page.run(`
        app.api.on('e', () => __heard.push('a'));
        app.api.on('e', () => __heard.push('b'));
    `);
    bridge.emit('e');
    assert.deepEqual(bridge.heard(), ['a', 'b']);
});

test('a failing listener does not stop the rest', () => {
    const bridge = loadBridge();
    bridge.page.run(`
        app.api.on('e', () => { throw new Error('listener broke'); });
        app.api.on('e', () => __heard.push('ran'));
    `);
    bridge.emit('e');
    assert.deepEqual(bridge.heard(), ['ran']);
    const errors = bridge.page.errors();
    assert.equal(errors.length, 1);
    assert.match(errors[0][0], /listener broke/);
});

test('emitting with no listeners is fine', () => {
    const bridge = loadBridge();
    assert.doesNotThrow(() => bridge.emit('nobody-listens', {}));
});

test('the page cannot replace __appEmit', () => {
    const bridge = loadBridge();
    bridge.page.run(`
        app.api.on('e', (d) => __heard.push(d));
        window.__appEmit = () => {};
        delete window.__appEmit;
    `);
    bridge.emit('e', 'still');
    assert.deepEqual(bridge.heard(), ['still']);
    assert.equal(bridge.page.get("Object.keys(window).includes('__appEmit')"), false);
});

test('in strict code, replacing __appEmit throws', () => {
    const bridge = loadBridge();
    assert.throws(() => bridge.page.run('"use strict"; window.__appEmit = null;'), /TypeError/);
});

// ---- drag regions ----------------------------------------------------------

test('a press in a drag region does not move the window by itself', () => {
    const bridge = loadBridge();
    bridge.mousedown(['drag']);
    bridge.mouseup();
    assert.deepEqual(bridge.posted(), []);
});

test('dragging past the threshold from a drag region starts a drag', () => {
    const bridge = loadBridge();
    bridge.mousedown(['drag']);
    bridge.mousemove(103, 12);
    assert.deepEqual(bridge.posted(), []);
    bridge.mousemove(110, 10);
    bridge.mousemove(130, 10);
    assert.deepEqual(bridge.posted(), [{ method: 'win.startDrag', args: null }]);
});

test('moving after the button is released does not drag', () => {
    const bridge = loadBridge();
    bridge.mousedown(['drag']);
    bridge.mouseup();
    bridge.mousemove(200, 200, false);
    assert.deepEqual(bridge.posted(), []);
});

test('moving with the button no longer held does not drag', () => {
    const bridge = loadBridge();
    bridge.mousedown(['drag']);
    bridge.mousemove(200, 200, false);
    bridge.mousemove(300, 300);
    assert.deepEqual(bridge.posted(), []);
});

test('a double click in a drag region maximizes', () => {
    const bridge = loadBridge();
    bridge.mousedown(['drag']);
    bridge.mouseup();
    bridge.mousedown(['drag'], 2);
    assert.deepEqual(bridge.posted(), [{ method: 'win.zoom', args: null }]);
});

test('dragging on the second press of a double click does not move', () => {
    const bridge = loadBridge();
    bridge.mousedown(['drag'], 2);
    bridge.mousemove(200, 200);
    assert.deepEqual(bridge.posted().map((m) => m.method), ['win.zoom']);
});

test('a triple click in a drag region can drag again', () => {
    const bridge = loadBridge();
    bridge.mousedown(['drag'], 3);
    bridge.mousemove(200, 10);
    assert.deepEqual(bridge.posted().map((m) => m.method), ['win.startDrag']);
});

test('presses outside drag regions are left alone', () => {
    const bridge = loadBridge();
    bridge.mousedown([]);
    bridge.mousedown([], 2);
    bridge.mousedown([]);
    bridge.mousemove(200, 200);
    assert.deepEqual(bridge.posted(), []);
});

test('controls inside a drag region are left alone', () => {
    const bridge = loadBridge();
    bridge.mousedown(['drag', 'control']);
    bridge.mousedown(['drag', 'control'], 2);
    bridge.mousedown(['drag', 'control']);
    bridge.mousemove(200, 200);
    assert.deepEqual(bridge.posted(), []);
});

test('only the primary button drags', () => {
    const bridge = loadBridge();
    bridge.mousedown(['drag'], 1, 1);
    bridge.mousedown(['drag'], 1, 2);
    bridge.mousemove(200, 200);
    assert.deepEqual(bridge.posted(), []);
});

test('the controls selector covers what a user interacts with', () => {
    const bridge = loadBridge();
    bridge.page.run(`
        __listeners.mousedown[0]({
            button: 0,
            detail: 1,
            target: {
                closest(s) {
                    if (s === '[data-app-drag]') return {};
                    globalThis.__selector = s;
                    return null;
                },
            },
        });
    `);
    const parts = bridge.page.get('__selector').split(',').map((s) => s.trim());
    for (const part of ['button', 'a', 'input', 'textarea', 'select', '[contenteditable]', '[data-app-nodrag]']) {
        assert.ok(parts.includes(part), part);
    }
});

// ---- strings ---------------------------------------------------------------

function loadStrings() {
    return loadBridge(undefined, stringsScript(
        { New: 'Nouveau', 'menu\u0004Open': 'Ouvrir' },
        { Close: 'Fermer' }));
}

test('app.strings.get gives the app\'s translation', () => {
    assert.equal(loadStrings().page.get("app.strings.get('New')"), 'Nouveau');
});

test('app.strings.get looks a context up with its msgid', () => {
    const { page } = loadStrings();
    assert.equal(page.get("app.strings.get('Open', 'menu')"), 'Ouvrir');
    assert.equal(page.get("app.strings.get('Open')"), 'Open');
});

test('app.strings.gtk gives GTK\'s translation', () => {
    const { page } = loadStrings();
    assert.equal(page.get("app.strings.gtk('Close')"), 'Fermer');
    assert.equal(page.get("app.strings.get('Close')"), 'Close');
});

test('app.strings give a string with no translation back as it was', () => {
    const { page } = loadStrings();
    assert.equal(page.get("app.strings.get('Quit')"), 'Quit');
    assert.equal(page.get("app.strings.get('constructor')"), 'constructor');
});

test('app.strings work with no strings handed over', () => {
    const { page } = loadBridge();
    assert.equal(page.get("app.strings.get('New')"), 'New');
    assert.equal(page.get("app.strings.gtk('Close')"), 'Close');
});

test('the bridge takes the strings out of the page\'s globals', () => {
    assert.equal(loadStrings().page.get('typeof window.__appStrings'), 'undefined');
});

// ---- notifications --------------------------------------------------------

test('app.notifications.send posts the notification with its buttons\' labels', () => {
    const bridge = loadBridge();
    bridge.page.run(`app.notifications.send('done', {
        title: 'Done', body: 'All of it', priority: 'high',
        buttons: [{ label: 'Again', onClicked: () => {} }],
    });`);
    assert.deepEqual(bridge.posted(), [{ method: 'notifications.send', args: {
        id: 'done', title: 'Done', body: 'All of it', priority: 'high', buttons: ['Again'],
    } }]);
});

test('clicking a notification or its buttons runs their callbacks', () => {
    const bridge = loadBridge();
    bridge.page.run(`app.notifications.send('done', {
        title: 'Done',
        onClicked: () => __heard.push('clicked'),
        buttons: [{ label: 'Again', onClicked: () => __heard.push('again') }, { label: 'Undo' }],
    });`);
    bridge.emit('notification', { id: 'done', button: -1 });
    bridge.emit('notification', { id: 'done', button: 0 });
    bridge.emit('notification', { id: 'done', button: 1 });
    bridge.emit('notification', { id: 'other', button: -1 });
    bridge.emit('notification', null);
    assert.deepEqual(bridge.heard(), ['clicked', 'again']);
});

test('a withdrawn notification\'s callbacks no longer run', () => {
    const bridge = loadBridge();
    bridge.page.run(`
        app.notifications.send('done', { title: 'Done', onClicked: () => __heard.push('clicked') });
        app.notifications.withdraw('done');
    `);
    bridge.emit('notification', { id: 'done', button: -1 });
    assert.deepEqual(bridge.heard(), []);
    assert.deepEqual(bridge.posted().at(-1), { method: 'notifications.withdraw', args: { id: 'done' } });
});
