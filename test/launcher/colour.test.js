import { rgbaToHex } from '../../src/launcher/colour.js';

describe('launcher/colour', () => {
    it('rgbaToHex gives #rrggbb', () => {
        expect(rgbaToHex({ red: 0x35 / 255, green: 0x84 / 255, blue: 0xe4 / 255, alpha: 1 })).toBe('#3584e4');
        expect(rgbaToHex({ red: 0, green: 0, blue: 0 })).toBe('#000000');
        expect(rgbaToHex({ red: 1, green: 1, blue: 1 })).toBe('#ffffff');
    });

    it('rgbaToHex rounds to the nearest step', () => {
        expect(rgbaToHex({ red: 0.5, green: 0.499, blue: 0.002 })).toBe('#807f01');
    });

    it('rgbaToHex clamps out-of-range channels', () => {
        expect(rgbaToHex({ red: 1.5, green: -0.2, blue: 0.5 })).toBe('#ff0080');
    });
});
