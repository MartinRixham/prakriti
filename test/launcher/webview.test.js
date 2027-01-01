import { Page } from '../page.js';
import { fireEvent, isSamePage } from '../../src/launcher/webview.js';

describe('launcher/webview', () => {
    // A web view that runs what it is asked to in a page.
    function fakeView(setup) {
        const page = new Page(setup);
        return { page, evaluate_javascript: (script) => page.run(script) };
    }

    it('fireEvent dispatches a CustomEvent with the detail', () => {
        const view = fakeView();
        fireEvent(view, 'apppopup', { id: 'm', value: [0, 1] });
        expect(view.page.events()).toEqual([{ type: 'apppopup', detail: { id: 'm', value: [0, 1] } }]);
    });

    it('fireEvent makes a real CustomEvent', () => {
        const view = fakeView('addEventListener("x", (e) => { globalThis.__isCustom = e instanceof CustomEvent; });');
        fireEvent(view, 'x', 1);
        expect(view.page.get('__isCustom')).toBeTrue();
    });

    it('fireEvent survives awkward strings', () => {
        const view = fakeView();
        const nasty = `quote " apostrophe ' backslash \\ newline \n </script>   ${'${x}'}`;
        fireEvent(view, `name'"`, { nasty });
        expect(view.page.events()).toEqual([{ type: `name'"`, detail: { nasty } }]);
    });

    it('fireEvent gives null for an undefined detail', () => {
        const view = fakeView();
        fireEvent(view, 'x');
        expect(view.page.events()).toEqual([{ type: 'x', detail: null }]);
    });

    it('isSamePage ignores the fragment, the query and how the path is escaped', () => {
        const page = 'file:///my%20app/it%27s/index.html';
        expect(isSamePage(`${page}#part`, page)).toBeTrue();
        expect(isSamePage(`${page}?a=1#part`, page)).toBeTrue();
        expect(isSamePage("file:///my%20app/it's/index.html", page)).toBeTrue();
    });

    it('isSamePage tells other pages apart', () => {
        const page = 'file:///app/index.html';
        expect(isSamePage('file:///app/other.html', page)).toBeFalse();
        expect(isSamePage('file:///app/index.html%23part', page)).toBeFalse();
        expect(isSamePage('https://example.org/app/index.html', page)).toBeFalse();
        expect(isSamePage('about:blank', page)).toBeFalse();
    });
});
