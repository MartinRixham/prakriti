import { assert, suite, test } from '../harness.js';
import { StatusPage } from '../../src/frontend/status-page.js';
import { FakeElement } from './lib/fake-element.js';

suite('frontend/status-page');

test('Shows its icon, title and description', async () => {
    const page =
        new StatusPage(
            'Empty',
            'Nothing here',
            'mimetypes/text-x-generic-symbolic.svg',
            null);

    const icon = new FakeElement();

    globalThis.app.api = { call: async () => '<svg data-name="mimetypes/text-x-generic-symbolic.svg"/>' };

    await page.iconImage().init(icon);

    assert.equal(icon.innerHTML, '<svg data-name="mimetypes/text-x-generic-symbolic.svg"/>');
    assert.ok(page.iconImage().visible());
    assert.equal(page.titleText().text(), 'Empty');
    assert.equal(page.descriptionText().text(), 'Nothing here');
    assert.ok(page.descriptionText().visible());
});

test('With no icon or description, hides them', async () => {
    const page = new StatusPage('Empty');

    assert.ok(!page.iconImage().visible());
    assert.ok(!page.descriptionText().visible());
});
