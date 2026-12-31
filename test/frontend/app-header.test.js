import './fake-app.js';
import { AppHeader } from '../../src/frontend/app-header.js';

describe('frontend/app-header', () => {
    it('Application title is App', async () => {

        const header = new AppHeader();

        expect(header.title().text()).toBe("App");
    });
});
