import { Popups } from '../../src/launcher/popups.js';
import { fakePopover } from './fakes.js';

describe('launcher/popups', () => {
    function setupPopups(uri = 'app://main/index.html') {
        const fired = [];
        const hosts = [];
        const opener = {
            uri: () => uri,
            fireEvent: (name, detail) => fired.push({ name, detail }),
        };
        const popups = new Popups(opener, (id, uri, anchor, data, arrow, session) => {
            const host = fakePopover(session);
            host.spec = { id, uri, anchor, data, arrow };
            hosts.push(host);
            return host;
        });
        return { popups, fired, hosts };
    }

    const OPEN = {
        type: 'open',
        id: 'main-menu',
        page: 'lib/html/menu-popup.html',
        anchor: { x: 939, y: 26, width: 34, height: 34 },
        data: { sections: [['Quit']] },
    };

    // ---- Popups ----------------------------------------------------------------

    it('open makes a popover for the page beside the opener', () => {
        const { popups, hosts } = setupPopups();
        popups.handle(OPEN);
        expect(hosts.length).toBe(1);
        expect(hosts[0].spec).toEqual({
            id: 'main-menu',
            uri: 'app://main/lib/html/menu-popup.html',
            anchor: { x: 939, y: 26, width: 34, height: 34 },
            data: { sections: [['Quit']] },
            arrow: true,
        });
        expect(popups.open().map((s) => s.id)).toEqual(['main-menu']);
    });

    it('open gives null data when there is none', () => {
        const { popups, hosts } = setupPopups();
        popups.handle({ ...OPEN, data: undefined });
        expect(hosts[0].spec.data).toBeNull();
    });

    it('open leaves the arrow off when asked to', () => {
        const { popups, hosts } = setupPopups();
        popups.handle({ ...OPEN, arrow: false });
        expect(hosts[0].spec.arrow).toBe(false);
    });

    it('open refuses a missing or odd id', () => {
        const { popups, hosts } = setupPopups();
        for (const id of [undefined, '', 7, ['main-menu'], { id: 'x' }]) {
            popups.handle({ ...OPEN, id });
        }
        expect(hosts.length).toBe(0);
    });

    it('open refuses pages outside the opener\'s directory', () => {
        const { popups, hosts } = setupPopups();
        for (const page of ['../x.html', '/etc/passwd', 'https://example.com/', '', undefined]) {
            popups.handle({ ...OPEN, page });
        }
        expect(hosts.length).toBe(0);
    });

    it('open does nothing while the opener has no page', () => {
        const { popups, hosts } = setupPopups(null);
        popups.handle(OPEN);
        expect(hosts.length).toBe(0);
    });

    it('reopening an id closes the old popup first', () => {
        const { popups, hosts, fired } = setupPopups();
        popups.handle(OPEN);
        hosts[0].session.pageMessage({ type: 'size', width: 10, height: 10 });
        popups.handle(OPEN);

        expect(hosts.length).toBe(2);
        expect(hosts[0].popdowns).toBe(1);
        expect(fired).toEqual([{ name: 'apppopup', detail: { id: 'main-menu', type: 'closed' } }]);
        // The old one going leaves the new one in place.
        expect(popups.open().length).toBe(1);
        expect(popups.open()[0]).toBe(hosts[1].session);
    });

    it('an old popup closing late leaves its replacement open', () => {
        const { popups, hosts, fired } = setupPopups();
        popups.handle(OPEN);
        const old = hosts[0];
        old.session.pageMessage({ type: 'size', width: 10, height: 10 });
        // This popover reports closed() some time after popdown().
        old.popdown = () => { old.popdowns++; };

        popups.handle(OPEN);
        old.session.closed();

        expect(popups.open().length).toBe(1);
        expect(popups.open()[0]).toBe(hosts[1].session);
        expect(fired).toEqual([{ name: 'apppopup', detail: { id: 'main-menu', type: 'closed' } }]);

        // And the replacement still closes by id.
        popups.handle({ type: 'close', id: 'main-menu' });
        expect(popups.open()).toEqual([]);
    });

    it('popups with different ids stay open together', () => {
        const { popups } = setupPopups();
        popups.handle(OPEN);
        popups.handle({ ...OPEN, id: 'other' });
        expect(popups.open().map((s) => s.id)).toEqual(['main-menu', 'other']);
    });

    it('the opener hears what its popup chose, then that it has gone', () => {
        const { popups, hosts, fired } = setupPopups();
        popups.handle(OPEN);
        hosts[0].session.pageMessage({ type: 'size', width: 10, height: 10 });
        hosts[0].session.pageMessage({ type: 'activate', value: [0, 2] });
        expect(fired).toEqual([
            { name: 'apppopup', detail: { id: 'main-menu', type: 'activate', value: [0, 2] } },
            { name: 'apppopup', detail: { id: 'main-menu', type: 'closed' } },
        ]);
        expect(popups.open()).toEqual([]);
    });

    it('the opener hears when GTK closes its popup', () => {
        const { popups, hosts, fired } = setupPopups();
        popups.handle(OPEN);
        hosts[0].session.closed();
        expect(fired).toEqual([{ name: 'apppopup', detail: { id: 'main-menu', type: 'closed' } }]);
        expect(popups.open()).toEqual([]);
    });

    it('the opener can close a popup by id', () => {
        const { popups, hosts } = setupPopups();
        popups.handle(OPEN);
        hosts[0].session.pageMessage({ type: 'size', width: 10, height: 10 });
        popups.handle({ type: 'close', id: 'main-menu' });
        expect(hosts[0].popdowns).toBe(1);
        expect(popups.open()).toEqual([]);
    });

    it('closing an id that is not open does nothing', () => {
        const { popups, fired } = setupPopups();
        expect(() => popups.handle({ type: 'close', id: 'nothing' })).not.toThrow();
        expect(fired).toEqual([]);
    });

    it('closeAll closes every popup', () => {
        const { popups, hosts, fired } = setupPopups();
        popups.handle(OPEN);
        popups.handle({ ...OPEN, id: 'other' });
        hosts[0].session.pageMessage({ type: 'size', width: 10, height: 10 });
        popups.closeAll();
        expect(popups.open()).toEqual([]);
        expect(hosts[0].popdowns).toBe(1);
        expect(hosts[1].disposed).toBe(1);
        expect(fired.length).toBe(2);
    });

    it('the opener\'s odd messages are ignored', () => {
        const { popups, hosts } = setupPopups();
        for (const msg of [undefined, null, 'open', 3, {}, { type: 'explode', id: 'x' }]) {
            popups.handle(msg);
        }
        expect(hosts.length).toBe(0);
    });
});
