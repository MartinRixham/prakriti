import { isPopupPage, resolvePage } from '../../src/launcher/paths.js';

describe('launcher/paths', () => {
    it('isPopupPage takes plain relative paths', () => {
        expect(isPopupPage('lib/html/menu-popup.html')).toBeTruthy();
        expect(isPopupPage('menu.html')).toBeTruthy();
        expect(isPopupPage('my-popup_2.html')).toBeTruthy();
        expect(isPopupPage('a..b.html')).toBeTruthy();
    });

    it('isPopupPage refuses paths that leave the directory', () => {
        expect(isPopupPage('../menu.html')).toBeFalsy();
        expect(isPopupPage('lib/../../menu.html')).toBeFalsy();
        expect(isPopupPage('lib/..')).toBeFalsy();
        expect(isPopupPage('/etc/passwd')).toBeFalsy();
    });

    it('isPopupPage refuses . segments', () => {
        expect(isPopupPage('./menu.html')).toBeFalsy();
        expect(isPopupPage('lib/./menu.html')).toBeFalsy();
    });

    it('isPopupPage refuses URLs and odd characters', () => {
        expect(isPopupPage('https://example.com/x.html')).toBeFalsy();
        expect(isPopupPage('javascript:alert(1)')).toBeFalsy();
        expect(isPopupPage('menu.html?x=1')).toBeFalsy();
        expect(isPopupPage('menu.html#top')).toBeFalsy();
        expect(isPopupPage('my menu.html')).toBeFalsy();
        expect(isPopupPage('lib\\menu.html')).toBeFalsy();
        expect(isPopupPage('menu%2ehtml')).toBeFalsy();
    });

    it('isPopupPage refuses what is not a non-empty string', () => {
        expect(isPopupPage('')).toBeFalsy();
        expect(isPopupPage(undefined)).toBeFalsy();
        expect(isPopupPage(null)).toBeFalsy();
        expect(isPopupPage(42)).toBeFalsy();
        expect(isPopupPage(['menu.html'])).toBeFalsy();
    });

    it('resolvePage puts the page beside its opener', () => {
        expect(resolvePage('app://main/index.html', 'lib/html/menu-popup.html')).toBe('app://main/lib/html/menu-popup.html');
        expect(resolvePage('app://main/sub/page.html', 'menu.html')).toBe('app://main/sub/menu.html');
    });

    it('resolvePage ignores the opener\'s query and fragment', () => {
        expect(resolvePage('app://main/index.html?a=/b/c#d/e', 'menu.html')).toBe('app://main/menu.html');
        expect(resolvePage('app://main/x/index.html#/route/deep', 'menu.html')).toBe('app://main/x/menu.html');
    });

    it('resolvePage works from a directory URI', () => {
        expect(resolvePage('app://main/', 'menu.html')).toBe('app://main/menu.html');
    });
});
