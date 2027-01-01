project('prakriti',
  version: '0.1.5',
  meson_version: '>= 1.0',
)

gjs = find_program('gjs')
fs = import('fs')
gnome = import('gnome')

libdir = get_option('datadir') / meson.project_name()
install_subdir('src/launcher', install_dir: libdir)
install_subdir('src/frontend/lib', install_dir: libdir / 'frontend')

if get_option('demo')

app_id = 'org.example.App'
appdir = get_option('prefix') / get_option('datadir') / 'app'

install_data('src/main.js', install_dir: appdir)
install_subdir('src/launcher', install_dir: appdir)
install_subdir('src/frontend', install_dir: appdir)

wrapper = configure_file(
  input: 'data/app.in',
  output: 'app-wrapper',
  configuration: { 'gjs': gjs.full_path(), 'appdir': appdir },
)

install_data(wrapper,
  rename: 'app',
  install_dir: get_option('bindir'),
  install_mode: 'rwxr-xr-x',
)

i18n = import('i18n')
subdir('po')

i18n.merge_file(
  input: 'data' / app_id + '.desktop.in',
  output: app_id + '.desktop',
  type: 'desktop',
  po_dir: 'po',
  install: true,
  install_dir: get_option('datadir') / 'applications',
)

# The about dialog's version is the metainfo's newest release, so it
# must be the project's.
metainfo_in = 'data' / app_id + '.metainfo.xml.in'
if not fs.read(metainfo_in).contains('<release version="' + meson.project_version() + '"')
  error(metainfo_in + ' has no release for version ' + meson.project_version())
endif

metainfo = i18n.merge_file(
  input: metainfo_in,
  output: app_id + '.metainfo.xml',
  type: 'xml',
  po_dir: 'po',
  install: true,
  install_dir: get_option('datadir') / 'metainfo',
)

subdir('help')

appstreamcli = find_program('appstreamcli', required: false)
if appstreamcli.found()
  test('metainfo', appstreamcli, args: ['validate', '--no-net', '--explain', metainfo])
endif

endif

test_stage = custom_target('test-stage',
  output: 'test-stage.stamp',
  command: ['sh', '-c',
    'rm -rf "$1" && mkdir -p "$1" && cp -R "$2/src" "$2/test" "$2/data" "$2/help" "$1" && touch "$3"',
    'sh', meson.current_build_dir() / 'test-stage',
    meson.current_source_dir(), '@OUTPUT@'],
  build_by_default: true,
  build_always_stale: true,
)

# The Jasmine runner from GJS's installed tests (Fedora's gjs-tests, and in
# the GNOME SDK). It takes one file, so each is a test of its own, which
# meson and GNOME Builder list apart. It exits with 0 even when a test
# fails: only the TAP it prints tells. The tests are skipped without it,
# unless -Dintegration_tests=enabled makes that an error.
minijasmine = find_program('minijasmine',
  dirs: ['/usr/libexec/installed-tests/gjs'],
  required: get_option('integration_tests').enabled(),
)

# minijasmine turns GJS's debug log on; no topics keeps it quiet.
minijasmine_env = ['GJS_DEBUG_TOPICS=']

unit_tests = [
  'frontend/lib/window', 'frontend/lib/close', 'frontend/lib/minimize', 'frontend/lib/maximize',
  'frontend/lib/button', 'frontend/lib/fonts', 'frontend/lib/toggles', 'frontend/lib/entry',
  'frontend/lib/spin-button', 'frontend/lib/scale', 'frontend/lib/progress-bar',
  'frontend/lib/drop-down', 'frontend/lib/menu-button', 'frontend/lib/context-menu',
  'frontend/lib/containers', 'frontend/lib/toast', 'frontend/lib/overshoot',
  'frontend/app-header', 'frontend/main-menu', 'frontend/gallery', 'launcher/paths',
  'launcher/colour', 'launcher/desktop', 'launcher/window-controller', 'launcher/popup-session',
  'launcher/popups', 'launcher/bridge', 'launcher/messaging', 'launcher/webview',
  'launcher/icons', 'launcher/strings', 'launcher/metainfo', 'launcher/window-state',
  'launcher/help', 'launcher/notifications', 'launcher/dialogs',
]
if minijasmine.found()
  foreach name : unit_tests
    test(name, minijasmine,
      args: [meson.current_build_dir() / 'test-stage/test' / name + '.test.js', '-m'],
      env: minijasmine_env,
      depends: test_stage,
      protocol: 'tap',
      suite: 'unit',
      workdir: meson.current_build_dir(),
    )
  endforeach
endif

# GTK and WebKit for real, in a headless mutter. By default they are
# skipped without one; -Dintegration_tests=enabled makes that an error.
# Each needs a process of its own: on a bus without xdg-desktop-portal, as
# run.sh's is, only the first web view in a process is given a viewport.
# Later ones lay out at 0x0, which fails any test that measures the page.
mutter = find_program('mutter', required: get_option('integration_tests'))
dbus_run_session = find_program('dbus-run-session', required: get_option('integration_tests'))
if minijasmine.found() and mutter.found() and dbus_run_session.found()
  foreach name : ['integration/window', 'integration/popup', 'integration/widgets']
    test(name, find_program('sh'),
      args: [files('test/integration/run.sh'),
        minijasmine, meson.current_build_dir() / 'test-stage/test' / name + '.test.js', '-m'],
      env: minijasmine_env,
      depends: test_stage,
      protocol: 'tap',
      suite: 'integration',
      workdir: meson.current_build_dir(),
    )
  endforeach
endif
