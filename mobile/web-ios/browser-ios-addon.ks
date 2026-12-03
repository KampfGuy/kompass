
# ---------------------------------------------------------- Kompass for iPhone (appended after the phone addon)
VERSION = replace(VERSION, " Android", " iPhone")
push(QUICK, ["↗", "Open in Safari", fn() { close_popups(); open_external(tab_url(current)) }])
