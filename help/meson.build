help_pages = ['index.page', 'gallery.page', 'sign-in.page', 'window.page', 'shortcuts.page']

# No translations yet: to add a language, list it in LINGUAS and add its
# <lang>/<lang>.po.
gnome.yelp(app_id, sources: help_pages)

yelp_check = find_program('yelp-check', required: false)
if yelp_check.found()
  foreach check : ['validate', 'links', 'orphans']
    test('help-' + check, yelp_check, args: [check, meson.current_source_dir() / 'C'])
  endforeach
endif
