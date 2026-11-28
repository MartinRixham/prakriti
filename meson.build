project('prakriti',
  version: '0.1.0',
  meson_version: '>= 1.0',
)

gjs = find_program('gjs')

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

endif

test_stage = custom_target('test-stage',
  output: 'test-stage.stamp',
  command: ['sh', '-c',
    'rm -rf "$1" && mkdir -p "$1" && cp -R "$2/src" "$2/test" "$1" && touch "$3"',
    'sh', meson.current_build_dir() / 'test-stage',
    meson.current_source_dir(), '@OUTPUT@'],
  build_by_default: true,
  build_always_stale: true,
)

test('unit', gjs,
  args: ['-m', meson.current_build_dir() / 'test-stage/test/run.js'],
  depends: test_stage,
  protocol: 'tap',
  workdir: meson.current_build_dir(),
)

# GTK and WebKit for real, in a headless mutter. By default they are
# skipped without one; -Dintegration_tests=enabled makes that an error.
mutter = find_program('mutter', required: get_option('integration_tests'))
dbus_run_session = find_program('dbus-run-session', required: get_option('integration_tests'))
if mutter.found() and dbus_run_session.found()
  test('integration', find_program('sh'),
    args: [files('test/integration/run.sh'),
      gjs, '-m', meson.current_build_dir() / 'test-stage/test/integration/run.js'],
    depends: test_stage,
    protocol: 'tap',
    suite: 'integration',
    workdir: meson.current_build_dir(),
  )
endif
