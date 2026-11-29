import { assert, suite, test } from '../../harness.js';
import { Button } from '../../../src/frontend/lib/button.js';
import { FakeElement } from './fake-element.js';

suite('frontend/button');

const buttonElement = () => new FakeElement({
    '.icon': new FakeElement(),
    '.label': new FakeElement(),
});

test('A click calls onClicked', async () => {
    let clicks = 0;
    const button = new Button('Save', '', () => clicks++);

    button.button().click();

    assert.equal(clicks, 1);
});

test('An insensitive button ignores clicks', async () => {
    let clicks = 0;
    const button = new Button('Save', '', () => clicks++);
    const element = buttonElement();

    button.sensitive = false;
    button.button().click();
    button.button().update(element);

    assert.equal(clicks, 0);
    assert.ok(element.disabled);
});

test('Shows its label, and a new one when it is set', async () => {
    const button = new Button('Save');
    const element = buttonElement();

    button.button().update(element);
    assert.equal(element.querySelector('.label').textContent, 'Save');

    button.label = 'Saved';
    button.button().update(element);
    assert.equal(element.querySelector('.label').textContent, 'Saved');
});

test('Has its style classes, and text-button for a label', async () => {
    const button = new Button('Delete', '', () => { }, ['destructive-action', 'pill']);
    const element = buttonElement();

    button.button().init(element);

    assert.deepEqual(element.classes(), ['destructive-action', 'pill', 'text-button']);
});

test('An icon button loads its icon through the app\'s api by default', async () => {
    let clicks = 0;
    const button = new Button('New', 'actions/list-add-symbolic.svg', () => clicks++);
    const element = buttonElement();

    const loaded = [];
    globalThis.app.api = { call: async (name, file) => { loaded.push([name, file]); return '<svg/>'; } };

    await button.button().init(element);
    button.button().click();

    assert.equal(clicks, 1);
    assert.deepEqual(loaded, [['icon', 'actions/list-add-symbolic.svg']]);
    assert.equal(element.querySelector('.icon').innerHTML, '<svg/>');
    assert.equal(button.label, '');
    assert.equal(element.title, 'New');
    assert.deepEqual(element.classes(), ['image-button']);
});
