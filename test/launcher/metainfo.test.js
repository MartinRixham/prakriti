import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk?version=4.0';

import { assert, suite, test } from '../harness.js';
import { parseMetainfo, parseXml, readMetainfo } from '../../src/launcher/metainfo.js';
import { aboutFromMetainfo } from '../../src/launcher/actions.js';

suite('launcher/metainfo');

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

test('reads the name, summary, developer, license and links', () => {
    assert.deepEqual(parseMetainfo(MERGED, ['C']), {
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

test('takes each string in the first language that has it', () => {
    const info = parseMetainfo(MERGED, ['de_DE.UTF-8', 'de_DE', 'de', 'C']);
    assert.equal(info.name, 'Notizen');
    assert.equal(info.summary, 'Dinge aufschreiben');
    assert.equal(info.releaseNotes, '<p>Neu in dieser Version:</p><ul><li>Suche</li><li>Tags</li></ul>');
    assert.equal(parseMetainfo(MERGED, ['fr', 'de']).name, 'Notes FR');
    assert.equal(parseMetainfo(MERGED, ['fr', 'de']).summary, 'Dinge aufschreiben');
});

test('the developer\'s name is not taken for the app\'s', () => {
    const info = parseMetainfo('<component><developer><name>Ada</name></developer></component>', ['C']);
    assert.equal(info.name, undefined);
    assert.equal(info.developer, 'Ada');
});

test('leaves out what the metainfo does not have', () => {
    assert.deepEqual(parseMetainfo('<component><id>a.b</id><releases/></component>', ['C']), { urls: {} });
});

test('refuses what is not metainfo', () => {
    assert.throws(() => parseMetainfo('<foo/>', ['C']), /root is not a component/);
    assert.throws(() => parseMetainfo('<component><name>a</summary></component>', ['C']), /closes <name>/);
    assert.throws(() => parseMetainfo('<component><name>a', ['C']), /not closed/);
    assert.throws(() => parseMetainfo('just text', ['C']), /no root element/);
});

test('parseXml decodes entities and reads both kinds of quotes', () => {
    assert.deepEqual(parseXml(`<a x="1 &amp; 2" y='&#x41;&#66;'>&lt;&apos;&quot;&gt;</a>`),
        { tag: 'a', attrs: { x: '1 & 2', y: 'AB' }, children: ['<\'">'] });
});

test('the demo\'s metainfo is what the about dialog shows', () => {
    const programDir = Gio.File.new_for_uri(import.meta.url).get_parent().resolve_relative_path('../../src');
    const info = readMetainfo('org.example.App', programDir, ['C']);
    assert.equal(info.name, 'App');
    assert.equal(info.version, '0.1.0');
    assert.equal(info.license, 'LGPL-2.1-or-later');
    assert.equal(info.urls.homepage, 'https://github.com/MartinRixham/prakriti');
});

test('readMetainfo gives null for an app with none', () => {
    const programDir = Gio.File.new_for_uri(import.meta.url).get_parent();
    assert.equal(readMetainfo('org.example.Missing', programDir, ['C']), null);
});

test('aboutFromMetainfo gives the about dialog\'s properties', () => {
    assert.deepEqual(aboutFromMetainfo(parseMetainfo(MERGED, ['C'])), {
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

test('aboutFromMetainfo gives a license GTK does not know as its SPDX name', () => {
    const about = aboutFromMetainfo({ license: 'EUPL-1.2', urls: {} });
    assert.equal(about.license, 'EUPL-1.2');
    assert.equal(about.license_type, undefined);
});

test('aboutFromMetainfo gives nothing for no metainfo', () => {
    assert.deepEqual(aboutFromMetainfo(null), {});
});
