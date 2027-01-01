import { openContextMenu } from '../../../src/frontend/lib/context-menu.js';
import { Menu } from '../../../src/frontend/lib/menu.js';
import { MenuButton } from '../../../src/frontend/lib/menu-button.js';

describe('frontend/lib/context-menu', () => {
    const posted = [];

    const listeners = [];

    const chosen = [];

    const menuOf = (name) => new Menu([[{ label: name, action: () => chosen.push(name) }]]);

    const tell = (detail) => listeners.forEach((listener) => listener({ detail }));

    // For all the tests, as it listens only once.
    beforeAll(() => {
        globalThis.addEventListener = (_type, listener) => listeners.push(listener);
        globalThis.webkit = { messageHandlers: { appPopup: { postMessage: (message) => posted.push(message) } } };
        globalThis.document = {
            documentElement: {
                dataset: {},
                style: { getPropertyValue: () => '' },
                classList: { contains: () => false },
            },
        };
        globalThis.fetch = async () => ({ text: async () => '' });
    });

    afterAll(() => {
        delete globalThis.addEventListener;
        delete globalThis.webkit;
        delete globalThis.document;
        delete globalThis.fetch;
    });

    beforeEach(() => {
        posted.length = 0;
        chosen.length = 0;
    });

    it('A menu opens at the point, without an arrow', () => {
        openContextMenu(menuOf('Copy'), 10.4, 20.6);

        expect(posted.length).toBe(1);
        expect(posted[0].type).toBe('open');
        expect(posted[0].anchor).toEqual({ x: 10, y: 21, width: 1, height: 1 });
        expect(posted[0].data.sections).toEqual([['Copy']]);
        expect(posted[0].arrow).toBe(false);
    });

    it('Choosing an item runs that of the menu opened last, once', () => {
        openContextMenu(menuOf('Copy'), 0, 0);
        openContextMenu(menuOf('Paste'), 0, 0);
        tell({ id: posted[1].id, type: 'activate', value: [0, 0] });

        expect(chosen).toEqual(['Paste']);
    });

    it('A context menu and a menu button keep to their own items', async () => {
        const button = new MenuButton(menuOf('Quit'));
        await button.onBind({});
        button.toggle({ getBoundingClientRect: () => ({ x: 1, y: 2, width: 3, height: 4 }) });
        openContextMenu(menuOf('Copy'), 0, 0);
        const [main, context] = posted;

        tell({ id: context.id, type: 'activate', value: [0, 0] });
        tell({ id: context.id, type: 'closed' });
        expect(chosen).toEqual(['Copy']);
        expect(button.open).toBe(true);

        tell({ id: main.id, type: 'activate', value: [0, 0] });
        tell({ id: main.id, type: 'closed' });
        expect(chosen).toEqual(['Copy', 'Quit']);
        expect(button.open).toBe(false);
    });
});
