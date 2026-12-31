import '../fake-app.js';
import { Button } from '../../../src/frontend/lib/button.js';
import { FakeElement } from './fake-element.js';

describe('frontend/lib/button', () => {
    const buttonElement = () => new FakeElement({
        '.icon': new FakeElement(),
        '.label': new FakeElement(),
    });

    it('A click calls onClicked', async () => {
        let clicks = 0;
        const button = new Button('Save', '', () => clicks++);

        button.button().click();

        expect(clicks).toBe(1);
    });

    it('An insensitive button ignores clicks', async () => {
        let clicks = 0;
        const button = new Button('Save', '', () => clicks++);
        const element = buttonElement();

        button.sensitive = false;
        button.button().click();
        button.button().update(element);

        expect(clicks).toBe(0);
        expect(element.disabled).toBeTruthy();
    });

    it('Shows its label, and a new one when it is set', async () => {
        const button = new Button('Save');
        const element = buttonElement();

        button.button().update(element);
        expect(element.querySelector('.label').textContent).toBe('Save');

        button.label = 'Saved';
        button.button().update(element);
        expect(element.querySelector('.label').textContent).toBe('Saved');
    });

    it('Has its style classes, and text-button for a label', async () => {
        const button = new Button('Delete', '', () => { }, ['destructive-action', 'pill']);
        const element = buttonElement();

        button.button().init(element);

        expect(element.classes()).toEqual(['destructive-action', 'pill', 'text-button']);
    });

    it('An icon button loads its icon through the app\'s api by default', async () => {
        let clicks = 0;
        const button = new Button('New', 'actions/list-add-symbolic.svg', () => clicks++);
        const element = buttonElement();

        const loaded = [];
        globalThis.app.api = { call: async (name, file) => { loaded.push([name, file]); return '<svg/>'; } };

        await button.button().init(element);
        button.button().click();

        expect(clicks).toBe(1);
        expect(loaded).toEqual([['icon', 'actions/list-add-symbolic.svg']]);
        expect(element.querySelector('.icon').innerHTML).toBe('<svg/>');
        expect(button.label).toBe('');
        expect(element.title).toBe('New');
        expect(element.classes()).toEqual(['image-button']);
    });
});
