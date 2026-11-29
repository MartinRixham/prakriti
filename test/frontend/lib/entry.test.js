import { assert, suite, test } from '../../harness.js';
import { Entry } from '../../../src/frontend/lib/entry.js';
import { FakeElement } from './fake-element.js';

suite('frontend/entry');

test('Typing sets the text and calls onChanged', async () => {
    const changes = [];
    const entry = new Entry('', (text) => changes.push(text));
    const element = new FakeElement();

    element.value = 'h';
    entry.entry().events.input({}, element);
    element.value = 'hi';
    entry.entry().events.input({}, element);

    assert.equal(entry.text, 'hi');
    assert.deepEqual(changes, ['h', 'hi']);
});

test('Enter calls onActivate with the text', async () => {
    const activated = [];
    const entry = new Entry('', () => { }, (text) => activated.push(text), 'query');

    entry.entry().events.keydown({ key: 'a' });
    entry.entry().events.keydown({ key: 'Enter' });

    assert.deepEqual(activated, ['query']);
});

test('Setting the text shows it, with the placeholder', async () => {
    const entry = new Entry('Name');
    const element = new FakeElement();

    entry.setText('Ada');
    entry.entry().update(element);

    assert.equal(element.value, 'Ada');
    assert.equal(element.placeholder, 'Name');
});

test('A password entry hides what is typed', async () => {
    const element = new FakeElement();

    new Entry('', () => { }, () => { }, '', true, 'Password').entry().init(element);

    assert.equal(element.type, 'password');
    assert.equal(element.attributes['aria-label'], 'Password');
});
