import Gio from 'gi://Gio';

import { Page } from '../page.js';
import { stringsScript } from '../../src/launcher/strings.js';

describe('launcher/bridge', () => {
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
                            // As onCall answers.
                            return __reply(msg).then((result) => JSON.stringify(result ?? null));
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

    it('app.api.call posts the name and args', () => {
        const bridge = loadBridge();
        const result = bridge.page.settle("app.api.call('icon', 'a.svg', 16)");
        expect(bridge.posted()).toEqual([{ method: 'api.call', args: { name: 'icon', args: ['a.svg', 16] } }]);
        expect(result).toEqual({ value: 'reply:api.call' });
    });

    it('app.api.call sends empty args when given none', () => {
        const bridge = loadBridge();
        bridge.page.run("app.api.call('ping')");
        expect(bridge.posted()).toEqual([{ method: 'api.call', args: { name: 'ping', args: [] } }]);
    });

    it('app.api.call hands back the launcher\'s rejection', () => {
        const bridge = loadBridge('() => Promise.reject(new Error("No such api: x"))');
        expect(bridge.page.settle("app.api.call('x')")).toEqual({ error: 'No such api: x' });
    });

    it('app.win calls post their methods with null args', () => {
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
        expect(posted.map((m) => m.method)).toEqual(['win.close', 'win.minimize', 'win.zoom', 'win.getState', 'win.startDrag', 'theme.get']);
        expect(posted.every((m) => m.args === null)).toBeTruthy();
    });

    it('app.actions.add posts the name and shortcuts', () => {
        const bridge = loadBridge();
        bridge.page.run("app.actions.add('find', ['<Control>f'], () => {});");
        expect(bridge.posted()).toEqual([{ method: 'actions.add', args: { name: 'find', accels: ['<Control>f'] } }]);
    });

    it('app.actions.activate posts the full name', () => {
        const bridge = loadBridge();
        bridge.page.run("app.actions.activate('app.quit');");
        expect(bridge.posted()).toEqual([{ method: 'actions.activate', args: { name: 'app.quit' } }]);
    });

    it('an action\'s callback runs when the launcher says it ran, and no other\'s', () => {
        const bridge = loadBridge();
        bridge.page.run(`
            app.actions.add('find', [], () => __heard.push('find'));
            app.actions.add('save', [], () => __heard.push('save'));
        `);
        bridge.emit('action', { name: 'find' });
        bridge.emit('action', { name: 'other' });
        bridge.emit('action', null);
        expect(bridge.heard()).toEqual(['find']);
    });

    it('adding an action again replaces its callback', () => {
        const bridge = loadBridge();
        bridge.page.run(`
            app.actions.add('find', [], () => __heard.push('old'));
            app.actions.add('find', [], () => __heard.push('new'));
        `);
        bridge.emit('action', { name: 'find' });
        expect(bridge.heard()).toEqual(['new']);
    });

    it('app.win methods work unbound, as the menu passes them', () => {
        const bridge = loadBridge();
        bridge.page.run('const { close } = app.win; close();');
        expect(bridge.posted()).toEqual([{ method: 'win.close', args: null }]);
    });

    it('app.win.confirmClose closes the window only if its callback agrees', () => {
        const bridge = loadBridge();
        bridge.page.run('app.win.confirmClose(() => __answer);');
        expect(bridge.posted()).toEqual([{ method: 'win.confirmClose', args: { confirm: true } }]);

        bridge.page.run('globalThis.__answer = Promise.resolve(false);');
        bridge.emit('confirm-close');
        expect(bridge.posted().length).toBe(1);

        bridge.page.run('globalThis.__answer = Promise.resolve(true);');
        bridge.emit('confirm-close');
        expect(bridge.posted().slice(1)).toEqual([{ method: 'win.close', args: { confirmed: true } }]);
    });

    it('the callback is asked once at a time, and again after it fails', () => {
        const bridge = loadBridge();
        bridge.page.run(`app.win.confirmClose(() => {
            __heard.push('asked');
            return new Promise((_, reject) => { globalThis.__fail = reject; });
        });`);
        bridge.emit('confirm-close');
        bridge.emit('confirm-close');
        expect(bridge.heard()).toEqual(['asked']);

        bridge.page.run(`__fail(new Error('No'));`);
        expect(bridge.page.errors()).toEqual([['Error: No']]);
        bridge.emit('confirm-close');
        expect(bridge.heard()).toEqual(['asked', 'asked']);
        expect(bridge.posted().length).toBe(1);
    });

    it('app.win.confirmClose(null) asks no more', () => {
        const bridge = loadBridge();
        bridge.page.run(`app.win.confirmClose(() => __heard.push('asked')); app.win.confirmClose(null);`);
        bridge.emit('confirm-close');
        expect(bridge.heard()).toEqual([]);
        expect(bridge.posted().at(-1)).toEqual({ method: 'win.confirmClose', args: { confirm: false } });
    });

    it('app.win.id is main', () => {
        expect(loadBridge().page.get('app.win.id')).toBe('main');
    });

    it('app.win.getState resolves with the launcher\'s reply', () => {
        const bridge = loadBridge('() => Promise.resolve({ win: "main", maximized: true })');
        expect(bridge.page.settle('app.win.getState()')).toEqual({ value: { win: 'main', maximized: true } });
    });

    // ---- events ----------------------------------------------------------------

    it('app.win.onState hears window-state', () => {
        const bridge = loadBridge();
        bridge.page.run('app.win.onState((s) => __heard.push(s));');
        bridge.emit('window-state', { maximized: true });
        expect(bridge.heard()).toEqual([{ maximized: true }]);
    });

    it('app.theme.on hears the dark setting alone', () => {
        const bridge = loadBridge();
        bridge.page.run('app.theme.on((dark) => __heard.push(dark));');
        bridge.emit('theme', { dark: true });
        bridge.emit('theme', { dark: false });
        expect(bridge.heard()).toEqual([true, false]);
    });

    it('app.api.on hears any named event', () => {
        const bridge = loadBridge();
        bridge.page.run("app.api.on('custom', (d) => __heard.push(d));");
        bridge.emit('custom', 1);
        bridge.emit('other', 2);
        expect(bridge.heard()).toEqual([1]);
    });

    it('listeners stop when unsubscribed', () => {
        const bridge = loadBridge();
        bridge.page.run('globalThis.__off = app.win.onState((s) => __heard.push(s));');
        bridge.emit('window-state', 1);
        bridge.page.run('__off();');
        bridge.emit('window-state', 2);
        expect(bridge.heard()).toEqual([1]);
    });

    it('every listener hears the event', () => {
        const bridge = loadBridge();
        bridge.page.run(`
            app.api.on('e', () => __heard.push('a'));
            app.api.on('e', () => __heard.push('b'));
        `);
        bridge.emit('e');
        expect(bridge.heard()).toEqual(['a', 'b']);
    });

    it('a failing listener does not stop the rest', () => {
        const bridge = loadBridge();
        bridge.page.run(`
            app.api.on('e', () => { throw new Error('listener broke'); });
            app.api.on('e', () => __heard.push('ran'));
        `);
        bridge.emit('e');
        expect(bridge.heard()).toEqual(['ran']);
        const errors = bridge.page.errors();
        expect(errors.length).toBe(1);
        expect(errors[0][0]).toMatch(/listener broke/);
    });

    it('emitting with no listeners is fine', () => {
        const bridge = loadBridge();
        expect(() => bridge.emit('nobody-listens', {})).not.toThrow();
    });

    it('the page cannot replace __appEmit', () => {
        const bridge = loadBridge();
        bridge.page.run(`
            app.api.on('e', (d) => __heard.push(d));
            window.__appEmit = () => {};
            delete window.__appEmit;
        `);
        bridge.emit('e', 'still');
        expect(bridge.heard()).toEqual(['still']);
        expect(bridge.page.get("Object.keys(window).includes('__appEmit')")).toBeFalse();
    });

    it('in strict code, replacing __appEmit throws', () => {
        const bridge = loadBridge();
        expect(() => bridge.page.run('"use strict"; window.__appEmit = null;')).toThrowError(/TypeError/);
    });

    // ---- drag regions ----------------------------------------------------------

    it('a press in a drag region does not move the window by itself', () => {
        const bridge = loadBridge();
        bridge.mousedown(['drag']);
        bridge.mouseup();
        expect(bridge.posted()).toEqual([]);
    });

    it('dragging past the threshold from a drag region starts a drag', () => {
        const bridge = loadBridge();
        bridge.mousedown(['drag']);
        bridge.mousemove(103, 12);
        expect(bridge.posted()).toEqual([]);
        bridge.mousemove(110, 10);
        bridge.mousemove(130, 10);
        expect(bridge.posted()).toEqual([{ method: 'win.startDrag', args: null }]);
    });

    it('moving after the button is released does not drag', () => {
        const bridge = loadBridge();
        bridge.mousedown(['drag']);
        bridge.mouseup();
        bridge.mousemove(200, 200, false);
        expect(bridge.posted()).toEqual([]);
    });

    it('moving with the button no longer held does not drag', () => {
        const bridge = loadBridge();
        bridge.mousedown(['drag']);
        bridge.mousemove(200, 200, false);
        bridge.mousemove(300, 300);
        expect(bridge.posted()).toEqual([]);
    });

    it('a double click in a drag region maximizes', () => {
        const bridge = loadBridge();
        bridge.mousedown(['drag']);
        bridge.mouseup();
        bridge.mousedown(['drag'], 2);
        expect(bridge.posted()).toEqual([{ method: 'win.zoom', args: null }]);
    });

    it('dragging on the second press of a double click does not move', () => {
        const bridge = loadBridge();
        bridge.mousedown(['drag'], 2);
        bridge.mousemove(200, 200);
        expect(bridge.posted().map((m) => m.method)).toEqual(['win.zoom']);
    });

    it('a triple click in a drag region can drag again', () => {
        const bridge = loadBridge();
        bridge.mousedown(['drag'], 3);
        bridge.mousemove(200, 10);
        expect(bridge.posted().map((m) => m.method)).toEqual(['win.startDrag']);
    });

    it('presses outside drag regions are left alone', () => {
        const bridge = loadBridge();
        bridge.mousedown([]);
        bridge.mousedown([], 2);
        bridge.mousedown([]);
        bridge.mousemove(200, 200);
        expect(bridge.posted()).toEqual([]);
    });

    it('controls inside a drag region are left alone', () => {
        const bridge = loadBridge();
        bridge.mousedown(['drag', 'control']);
        bridge.mousedown(['drag', 'control'], 2);
        bridge.mousedown(['drag', 'control']);
        bridge.mousemove(200, 200);
        expect(bridge.posted()).toEqual([]);
    });

    it('only the primary button drags', () => {
        const bridge = loadBridge();
        bridge.mousedown(['drag'], 1, 1);
        bridge.mousedown(['drag'], 1, 2);
        bridge.mousemove(200, 200);
        expect(bridge.posted()).toEqual([]);
    });

    it('the controls selector covers what a user interacts with', () => {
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
            expect(parts.includes(part)).withContext(part).toBeTruthy();
        }
    });

    // ---- strings ---------------------------------------------------------------

    function loadStrings() {
        return loadBridge(undefined, stringsScript(
            { New: 'Nouveau', 'menu\u0004Open': 'Ouvrir' },
            { Close: 'Fermer' }));
    }

    it('app.strings.get gives the app\'s translation', () => {
        expect(loadStrings().page.get("app.strings.get('New')")).toBe('Nouveau');
    });

    it('app.strings.get looks a context up with its msgid', () => {
        const { page } = loadStrings();
        expect(page.get("app.strings.get('Open', 'menu')")).toBe('Ouvrir');
        expect(page.get("app.strings.get('Open')")).toBe('Open');
    });

    it('app.strings.gtk gives GTK\'s translation', () => {
        const { page } = loadStrings();
        expect(page.get("app.strings.gtk('Close')")).toBe('Fermer');
        expect(page.get("app.strings.get('Close')")).toBe('Close');
    });

    it('app.strings give a string with no translation back as it was', () => {
        const { page } = loadStrings();
        expect(page.get("app.strings.get('Quit')")).toBe('Quit');
        expect(page.get("app.strings.get('constructor')")).toBe('constructor');
    });

    it('app.strings work with no strings handed over', () => {
        const { page } = loadBridge();
        expect(page.get("app.strings.get('New')")).toBe('New');
        expect(page.get("app.strings.gtk('Close')")).toBe('Close');
    });

    it('the bridge takes the strings out of the page\'s globals', () => {
        expect(loadStrings().page.get('typeof window.__appStrings')).toBe('undefined');
    });

    // ---- files ----------------------------------------------------------------

    it('app.files.onOpen asks for the files, and hears of them until it is taken off', () => {
        const bridge = loadBridge();
        bridge.page.run('globalThis.__heard = []; globalThis.__off = app.files.onOpen((files) => __heard.push(files));');
        expect(bridge.posted().map(({ method }) => method)).toEqual(['files.listen']);

        bridge.page.run(`__appEmit('open-files', [{ name: 'a.txt' }]); __off(); __appEmit('open-files', []);`);
        expect(bridge.page.get('__heard')).toEqual([[{ name: 'a.txt' }]]);
    });

    // ---- dialogs --------------------------------------------------------------

    it('app.dialogs.alert posts the alert, and resolves with the response', () => {
        const bridge = loadBridge('() => Promise.resolve("save")');
        const result = bridge.page.settle(`app.dialogs.alert({
            heading: 'Save?', responses: [{ id: 'save', label: '_Save' }], defaultResponse: 'save',
        })`);
        expect(bridge.posted()).toEqual([{ method: 'dialogs.alert', args: {
            heading: 'Save?', responses: [{ id: 'save', label: '_Save' }], defaultResponse: 'save',
        } }]);
        expect(result).toEqual({ value: 'save' });
    });

    // ---- notifications --------------------------------------------------------

    it('app.notifications.send posts the notification with its buttons\' labels', () => {
        const bridge = loadBridge();
        bridge.page.run(`app.notifications.send('done', {
            title: 'Done', body: 'All of it', priority: 'high',
            buttons: [{ label: 'Again', onClicked: () => {} }],
        });`);
        expect(bridge.posted()).toEqual([{ method: 'notifications.send', args: {
            id: 'done', title: 'Done', body: 'All of it', priority: 'high', buttons: ['Again'],
        } }]);
    });

    it('clicking a notification or its buttons runs their callbacks', () => {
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
        expect(bridge.heard()).toEqual(['clicked', 'again']);
    });

    it('a withdrawn notification\'s callbacks no longer run', () => {
        const bridge = loadBridge();
        bridge.page.run(`
            app.notifications.send('done', { title: 'Done', onClicked: () => __heard.push('clicked') });
            app.notifications.withdraw('done');
        `);
        bridge.emit('notification', { id: 'done', button: -1 });
        expect(bridge.heard()).toEqual([]);
        expect(bridge.posted().at(-1)).toEqual({ method: 'notifications.withdraw', args: { id: 'done' } });
    });
});
