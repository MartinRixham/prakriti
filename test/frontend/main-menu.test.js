import { assert, suite, test } from '../harness.js';
import { MainMenu } from '../../src/frontend/main-menu.js';

suite('frontend/main-menu');

test('Close app from main menu', async () => {

    debugger;
    const menu = new MainMenu();

    menu.activate([1, 0])

    assert.ok(app.win.closed);
});
