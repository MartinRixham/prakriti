import '../fake-app.js';
import { Maximize } from '../../../src/frontend/lib/maximize.js'

describe('frontend/lib/maximize', () => {
    it('Maximize small window on click', async () => {

        let maximized = false;

        const attributes = {};
        const element = {
            setAttribute: (name, value) => { attributes[name] = value; },
        };

        const maximize = new Maximize(
            { zoom: () => { maximized = true } },
            () => { },
            () => maximized);

        await maximize.control().update(element);

        expect(element.title).toBe('Maximize');
        expect(attributes['aria-label']).toBe('Maximize');

        maximize.control().click()
        await maximize.control().update(element);

        expect(maximized).toBeTruthy();

        expect(element.title).toBe('Restore');
        expect(attributes['aria-label']).toBe('Restore');
    });

    it('Restore maximized window on click', async () => {

        let maximized = true;

        const attributes = {};
        const element = {
            setAttribute: (name, value) => { attributes[name] = value; },
        };

        const maximize = new Maximize(
            { zoom: () => { maximized = false } },
            () => { },
            () => maximized);

        await maximize.control().update(element);

        expect(element.title).toBe('Restore');
        expect(attributes['aria-label']).toBe('Restore');

        maximize.control().click()
        await maximize.control().update(element);

        expect(maximized).toBeFalsy();

        expect(element.title).toBe('Maximize');
        expect(attributes['aria-label']).toBe('Maximize');
    });
});
