import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk?version=4.0';

import { parseMetainfo, parseXml, readMetainfo } from '../../src/launcher/metainfo.js';
import { aboutFromMetainfo } from '../../src/launcher/actions.js';

describe('launcher/metainfo', () => {
    // As i18n.merge_file writes it: each translation after what it translates.
    const MERGED = `<?xml version="1.0" encoding="UTF-8"?>
<!-- A comment -->
<component type="desktop-application">
  <id>org.example.App</id>
  <project_license>GPL-3.0-or-later</project_license>
  <name>Notes</name>
  <name xml:lang="de">Notizen</name>
  <name xml:lang="fr">Notes FR</name>
  <summary>Write things down &amp; keep them</summary>
  <summary xml:lang="de">Dinge aufschreiben</summary>
  <description><p>About the app.</p></description>
  <developer id="org.example">
    <name>Ada Lovelace</name>
  </developer>
  <url type="homepage">https://example.org</url>
  <url type="bugtracker">https://example.org/issues</url>
  <url type="help">https://example.org/help</url>
  <content_rating type="oars-1.1"/>
  <releases>
    <release version="2.0" date="2026-11-01">
      <description>
        <p>New in <em>this</em> release &lt;2&gt;:</p>
        <p xml:lang="de">Neu in dieser Version:</p>
        <ul>
          <li>Search</li>
          <li xml:lang="de">Suche</li>
          <li>Tags</li>
        </ul>
      </description>
    </release>
    <release version="1.0" date="2026-01-01"/>
  </releases>
</component>
`;

    it('reads the name, summary, developer, license and links', () => {
        expect(parseMetainfo(MERGED, ['C'])).toEqual({
            name: 'Notes',
            summary: 'Write things down & keep them',
            developer: 'Ada Lovelace',
            license: 'GPL-3.0-or-later',
            version: '2.0',
            releaseNotes: '<p>New in <em>this</em> release &lt;2&gt;:</p><ul><li>Search</li><li>Tags</li></ul>',
            urls: {
                homepage: 'https://example.org',
                bugtracker: 'https://example.org/issues',
                help: 'https://example.org/help',
            },
        });
    });

    it('takes each string in the first language that has it', () => {
        const info = parseMetainfo(MERGED, ['de_DE.UTF-8', 'de_DE', 'de', 'C']);
        expect(info.name).toBe('Notizen');
        expect(info.summary).toBe('Dinge aufschreiben');
        expect(info.releaseNotes).toBe('<p>Neu in dieser Version:</p><ul><li>Suche</li><li>Tags</li></ul>');
        expect(parseMetainfo(MERGED, ['fr', 'de']).name).toBe('Notes FR');
        expect(parseMetainfo(MERGED, ['fr', 'de']).summary).toBe('Dinge aufschreiben');
    });

    it('the developer\'s name is not taken for the app\'s', () => {
        const info = parseMetainfo('<component><developer><name>Ada</name></developer></component>', ['C']);
        expect(info.name).toBeUndefined();
        expect(info.developer).toBe('Ada');
    });

    it('leaves out what the metainfo does not have', () => {
        expect(parseMetainfo('<component><id>a.b</id><releases/></component>', ['C'])).toEqual({ urls: {} });
    });

    it('refuses what is not metainfo', () => {
        expect(() => parseMetainfo('<foo/>', ['C'])).toThrowError(/root is not a component/);
        expect(() => parseMetainfo('<component><name>a</summary></component>', ['C'])).toThrowError(/closes <name>/);
        expect(() => parseMetainfo('<component><name>a', ['C'])).toThrowError(/not closed/);
        expect(() => parseMetainfo('just text', ['C'])).toThrowError(/no root element/);
    });

    it('parseXml decodes entities and reads both kinds of quotes', () => {
        expect(parseXml(`<a x="1 &amp; 2" y='&#x41;&#66;'>&lt;&apos;&quot;&gt;</a>`)).toEqual({ tag: 'a', attrs: { x: '1 & 2', y: 'AB' }, children: ['<\'">'] });
    });

    it('the demo\'s metainfo is what the about dialog shows', () => {
        const programDir = Gio.File.new_for_uri(import.meta.url).get_parent().resolve_relative_path('../../src');
        const info = readMetainfo('org.example.App', programDir, ['C']);
        expect(info.name).toBe('App');
        expect(info.version).toBe('0.1.4');
        expect(info.license).toBe('LGPL-2.1-or-later');
        expect(info.urls.homepage).toBe('https://github.com/MartinRixham/prakriti');
    });

    it('readMetainfo gives null for an app with none', () => {
        const programDir = Gio.File.new_for_uri(import.meta.url).get_parent();
        expect(readMetainfo('org.example.Missing', programDir, ['C'])).toBeNull();
    });

    it('aboutFromMetainfo gives the about dialog\'s properties', () => {
        expect(aboutFromMetainfo(parseMetainfo(MERGED, ['C']))).toEqual({
            application_name: 'Notes',
            comments: 'Write things down & keep them',
            developer_name: 'Ada Lovelace',
            version: '2.0',
            release_notes: '<p>New in <em>this</em> release &lt;2&gt;:</p><ul><li>Search</li><li>Tags</li></ul>',
            release_notes_version: '2.0',
            website: 'https://example.org',
            issue_url: 'https://example.org/issues',
            support_url: 'https://example.org/help',
            license_type: Gtk.License.GPL_3_0,
        });
    });

    it('aboutFromMetainfo gives a license GTK does not know as its SPDX name', () => {
        const about = aboutFromMetainfo({ license: 'EUPL-1.2', urls: {} });
        expect(about.license).toBe('EUPL-1.2');
        expect(about.license_type).toBeUndefined();
    });

    it('aboutFromMetainfo gives nothing for no metainfo', () => {
        expect(aboutFromMetainfo(null)).toEqual({});
    });
});
