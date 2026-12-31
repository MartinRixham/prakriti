import './fake-app.js';
import { MainMenu } from '../../src/frontend/main-menu.js';

describe('frontend/main-menu', () => {
    it('About App in the main menu shows the about dialog', async () => {

        app.actions.activated = [];

        new MainMenu().activate([0, 3]);

        expect(app.actions.activated).toEqual(['app.about']);
    });

    it('Help in the main menu opens the help', async () => {

        app.actions.activated = [];

        new MainMenu().activate([0, 2]);

        expect(app.actions.activated).toEqual(['app.help']);
    });

    it('Quit in the main menu quits the app', async () => {

        app.actions.activated = [];

        const menu = new MainMenu();

        menu.activate([1, 0])

        expect(app.actions.activated).toEqual(['app.quit']);
    });
});
