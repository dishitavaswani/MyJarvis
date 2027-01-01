"""Small offline GTK workspace. Run only inside the isolated test desktop."""
import json
import os
from pathlib import Path

import gi
gi.require_version("Gtk", "3.0")
from gi.repository import Gtk

os.umask(0o077)
window = Gtk.Window(title="Jarvis local board")
window.connect("destroy", Gtk.main_quit)
panel = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=10)
panel.set_border_width(24)
window.add(panel)
entry = Gtk.Entry()
entry.set_placeholder_text("Task title")
entry.get_accessible().set_name("Task title")
panel.add(entry)
save = Gtk.Button(label="Save locally")
panel.add(save)
status = Gtk.Label(label="No task saved")
panel.add(status)


def record(event):
    with (Path.home() / "jarvis-board.jsonl").open("a", encoding="utf-8") as log:
        log.write(json.dumps(event) + "\n")


def submit(_):
    if entry.get_text().strip():
        record({"title": entry.get_text()})
        status.set_text("Saved " + entry.get_text())
        entry.set_text("")


save.connect("clicked", submit)
for name in ("Review draft", "Check formatting", "Archive notes"):
    item = Gtk.CheckButton(label=name)
    item.connect("toggled", lambda box: record({"item": box.get_label(), "done": box.get_active()}))
    panel.add(item)
window.show_all()
Gtk.main()
