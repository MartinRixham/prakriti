import { Entry } from '../../../src/frontend/lib/entry.js';
import { FakeElement } from './fake-element.js';

describe('frontend/lib/entry', () => {
    it('Typing sets the text and calls onChanged', async () => {
        const changes = [];
        const entry = new Entry('', (text) => changes.push(text));
        const element = new FakeElement();

        element.value = 'h';
        entry.entry().events.input({}, element);
        element.value = 'hi';
        entry.entry().events.input({}, element);

        expect(entry.text).toBe('hi');
        expect(changes).toEqual(['h', 'hi']);
    });

    it('Enter calls onActivate with the text', async () => {
        const activated = [];
        const entry = new Entry('', () => { }, (text) => activated.push(text), 'query');

        entry.entry().events.keydown({ key: 'a' });
        entry.entry().events.keydown({ key: 'Enter' });

        expect(activated).toEqual(['query']);
    });

    it('Setting the text shows it, with the placeholder', async () => {
        const entry = new Entry('Name');
        const element = new FakeElement();

        entry.setText('Ada');
        entry.entry().update(element);

        expect(element.value).toBe('Ada');
        expect(element.placeholder).toBe('Name');
    });

    it('A password entry hides what is typed', async () => {
        const element = new FakeElement();

        new Entry('', () => { }, () => { }, '', true, 'Password').entry().init(element);

        expect(element.type).toBe('password');
        expect(element.attributes['aria-label']).toBe('Password');
    });
});
