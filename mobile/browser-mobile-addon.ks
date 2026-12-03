
# ==================================================================
#  Kompass for Android additions (phone / tablet build only).
#  mobile/build-web.js appends this block to resources/browser.ks when
#  it builds the APK, so the Windows browser.ks stays exactly as it is.
#  Everything above still works; this adapts it for touch screens:
#   - a bottom bar like a phone browser: Back, Forward, Home, Tabs, Menu
#   - a tab switcher sheet instead of the desktop tab strip
#   - the sidebar apps (Game Designer, Design, Work) as a slide-in drawer
#   - long-press anywhere (or on a link) = the Kompass quick menu
#  Edit it like the rest of browser.ks: ⚡ editor -> "★ browser.ks".
# ==================================================================
VERSION = VERSION + " Android"
let MOBILE = true

# ---------------------------------------------------------- bottom bar
let mbar = row(ui, "mbar")
let m_back = button(mbar, "‹", fn() { tab_back(current) }, "mb")
settip(m_back, "Back")
let m_fwd = button(mbar, "›", fn() { tab_forward(current) }, "mb")
settip(m_fwd, "Forward")
let m_home = button(mbar, "⌂", fn() { go(settings.home) }, "mb")
settip(m_home, "Home")
let m_tabs = button(mbar, "1", fn() { m_tab_sheet() }, "mb mb-tabs")
settip(m_tabs, "Tabs")
let m_menu = button(mbar, "⋮", fn() { m_quick() }, "mb mb-menu")
settip(m_menu, "Menu")

fn m_sync() {
  settext(m_tabs, str(len(order)))
  if current != nil {
    enable(m_fwd, tab_can_forward(current))
  }
}
every(400, fn() { m_sync() })

# reload / stop right inside the address bar (phones have no room for the desktop nav buttons)
let m_reload = button(omni, "↻", fn() { tab_reload(current) }, "star m-reload")
settip(m_reload, "Reload")

# ---------------------------------------------------------- tab switcher
fn m_tab_title(id) {
  let t = tabs[str(id)]
  if t == nil { return "" }
  let s = t.title
  if s == nil or s == "" { s = tab_url(id) }
  if s == nil or s == "" { s = "New tab" }
  return s
}
fn m_tab_sheet() {
  close_popups()
  let m = popup(0, 100000, "m-sheet")
  let h = row(m, "m-sheet-head")
  label(h, str(len(order)) + (len(order) == 1 and " tab" or " tabs"), "m-sheet-title")

  button(h, "+  New tab", fn() { close_popups(); new_tab(settings.home) }, "pill m-newtab")
  let list = col(m, "m-tablist")
  for t in order {
    let id = t
    let r = row(list, "m-tabitem")
    togglestyle(r, "active", id == current)
    let txt = col(r, "m-tabtext")
    label(txt, m_tab_title(id), "m-tabname")
    label(txt, domain(tab_url(id)), "m-taburl")
    on_click(r, fn() { if tabs[str(id)] != nil { close_popups(); select_tab(id) } })
    button(r, "×", fn() { close_tab(id); close_popups(); m_tab_sheet() }, "m-tabx")
  }
}

# ---------------------------------------------------------- menu (the Kompass quick menu, phone sized)
push(QUICK, ["⌂", "Home", fn() { go(settings.home) }])
push(QUICK, ["⚡", "Editor", fn() { open_editor() }])
push(QUICK, ["🏪", "Kugel Store", fn() { open_page("kompass://store") }])
push(QUICK, ["▶", "YouTube", fn() { go("https://www.youtube.com/") }])
push(QUICK, ["🧩", "Apps", fn() { m_drawer() }])
push(QUICK, ["★", "Bookmarks", fn() { open_page("kompass://bookmarks") }])
push(QUICK, ["🕘", "History", fn() { open_page("kompass://history") }])
fn m_quick() { quick_menu(100000, 100000, false, "") }

# ---------------------------------------------------------- sidebar apps as a drawer
fn m_drawer() {
  if settings.sidebar == "hidden" { settings.sidebar = "open" } else { settings.sidebar = "hidden" }
  save_settings()
  draw_sidebar()
}
let m_scrim = box(ui, "m-scrim")
on_click(m_scrim, fn() { settings.sidebar = "hidden"; save_settings(); draw_sidebar() })

# ---------------------------------------------------------- first start on a phone
if settings.mobile_setup == nil {
  settings.mobile_setup = 1
  settings.sidebar = "hidden"
  settings.bookmarks_bar = false
  save_settings()
  show(bmbar, false)
  draw_sidebar()
}
if settings.sidebar == "rail" { settings.sidebar = "hidden"; draw_sidebar() }

# on a phone a menu closes as soon as you pick something in it
fn m_closing(f) { return fn() { close_popups(); f() } }
for i in range(len(QUICK)) { QUICK[i][2] = m_closing(QUICK[i][2]) }
