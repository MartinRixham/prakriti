import { assert, suite, test } from '../harness.js';
import { MainMenu } from '../../src/frontend/main-menu.js';

suite('frontend/main-menu');

test('Quit in the main menu quits the app', async () => {

    const menu = new MainMenu();

    menu.activate([1, 0])

    assert.deepEqual(app.actions.activated, ['app.quit']);
});
