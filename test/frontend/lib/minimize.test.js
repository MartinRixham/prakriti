import '../fake-app.js';
import { Minimize } from '../../../src/frontend/lib/minimize.js'

describe('frontend/lib/minimize', () => {
    it('Minimize window on click', async () => {

        let minimized = false;

        const attributes = {};
        const element = {
            setAttribute: (name, value) => { attributes[name] = value; },
        };

        const minimize = new Minimize({
            minimize() { minimized = true }
        },
            () => { });

        await minimize.onBind(element);

        expect(element.title).toBe('Minimize');
        expect(attributes['aria-label']).toBe('Minimize');

        minimize.control().click()

        expect(minimized).toBeTruthy();
    });
});
