import { Menu } from '../../../src/frontend/lib/menu.js';
import { MenuButton } from '../../../src/frontend/lib/menu-button.js';

describe('frontend/lib/menu-button', () => {
    // What pressing a button for `menu` asks of the launcher.
    function opened(menu) {
        const posted = [];
        globalThis.webkit = { messageHandlers: { appPopup: { postMessage: (msg) => posted.push(msg) } } };
        globalThis.document = {
            documentElement: {
                dataset: {},
                style: { getPropertyValue: () => '' },
                classList: { contains: () => false },
            },
        };

        try {
            new MenuButton(menu).toggle({ getBoundingClientRect: () => ({ x: 1, y: 2, width: 3, height: 4 }) });
        }
        finally {
            delete globalThis.webkit;
            delete globalThis.document;
        }

        return posted;
    }

    it('A menu opens with an arrow', async () => {
        const [message] = opened(new Menu([[{ label: 'Quit' }]]));

        expect(message.type).toBe('open');
        expect(message.anchor).toEqual({ x: 1, y: 2, width: 3, height: 4 });
        expect(message.data.sections).toEqual([['Quit']]);
        expect(message.arrow).toBe(true);
    });

    it('A menu can open without an arrow', async () => {
        const [message] = opened(new Menu([[{ label: 'Quit' }]], false));

        expect(message.arrow).toBe(false);
    });
});
