import { Page } from '../page.js';
import { fireEvent } from '../../src/launcher/webview.js';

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
});
