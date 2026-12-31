import GLib from 'gi://GLib';

import { iconApi } from '../../src/launcher/icons.js';

describe('launcher/icons', () => {
    const dir = GLib.dir_make_tmp('prakriti-icons-XXXXXX');
    GLib.file_set_contents(`${dir}/go-home-symbolic.svg`,
        '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><path fill="#222" d="M0 0"/></svg>');
    afterAll(() => {
        GLib.unlink(`${dir}/go-home-symbolic.svg`);
        GLib.rmdir(dir);
    });

    const icon = iconApi(dir);

    it('icon gives the SVG without fill, width and height', async () => {
        expect(await icon('go-home-symbolic.svg')).toBe('<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0"/></svg>');
    });

    it('icon refuses paths that leave the icon directory', async () => {
        await expectAsync(icon('../secret.svg')).toBeRejected();
        await expectAsync(icon('a/../../b.svg')).toBeRejected();
    });

    it('icon refuses a file that is not a string', async () => {
        await expectAsync(icon(undefined)).toBeRejected();
    });
});
