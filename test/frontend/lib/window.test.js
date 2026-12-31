import { Window } from '../../../src/frontend/lib/window.js'

describe('frontend/lib/window', () => {
    it('Set header bar', async () => {

        const headerBar = {}

        const window = new Window(headerBar);

        expect(window.headerBar).toBe(headerBar);
    });

    it('Pass button layout to header bar', async () => {

        const layoutString = "some,layout:string"

        let buttonLayout;

        const window = new Window({
            setButtonLayout(layout) {
                buttonLayout = layout;
            }
        });

        window.setButtonLayout(layoutString);

        expect(buttonLayout).toBe(layoutString);
    });

    it('Set window theme light', async () => {

        const window = new Window({});

        window.setTheme(false);

        expect(window.theme).toBe("light");
    });

    it('Set window theme dark', async () => {

        const window = new Window({});

        window.setTheme(true);

        expect(window.theme).toBe("dark");
    });
});
