
# ---------------------------------------------------------- Kompass Web (Add to Home Screen app; appended after the phone addon)
# A web app cannot host other sites itself: they open in frames, and many big sites (Google, YouTube, banks...) refuse
# to be framed. "Open in Safari" sends the current page to the real browser.
VERSION = replace(VERSION, " Android", " Web")
push(QUICK, ["↗", "Open in Safari", fn() { close_popups(); open_external(tab_url(current)) }])
