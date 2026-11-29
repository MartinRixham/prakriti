import { assert, suite, test } from '../harness.js';
import { MainMenu } from '../../src/frontend/main-menu.js';

suite('frontend/main-menu');

test('About App in the main menu shows the about dialog', async () => {

    app.actions.activated = [];

    new MainMenu().activate([0, 3]);

    assert.deepEqual(app.actions.activated, ['app.about']);
});

test('Help in the main menu opens the help', async () => {

    app.actions.activated = [];

    new MainMenu().activate([0, 2]);

    assert.deepEqual(app.actions.activated, ['app.help']);
});

test('Quit in the main menu quits the app', async () => {

    app.actions.activated = [];

    const menu = new MainMenu();

    menu.activate([1, 0])

    assert.deepEqual(app.actions.activated, ['app.quit']);
});
