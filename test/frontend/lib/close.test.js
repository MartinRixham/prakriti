import '../fake-app.js';
import { Close } from '../../../src/frontend/lib/close.js'

describe('frontend/lib/close', () => {
    it('Close window on click', async () => {

        let closed = false;

        const attributes = {};
        const element = {
            setAttribute: (name, value) => { attributes[name] = value; },
        };

        const close = new Close({
            close() { closed = true }
        },
            () => { });

        await close.onBind(element);

        expect(element.title).toBe('Close');
        expect(attributes['aria-label']).toBe('Close');

        close.control().click()

        expect(closed).toBeTruthy();
    });
});
