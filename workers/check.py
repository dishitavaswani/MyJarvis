"""Parse a staged proposal without executing generated source."""
import json
import shutil
import sys
from pathlib import Path
from html.parser import HTMLParser

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "phase1"))
from isolation import isolated, grant, run


class Markup(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tags = set()

    def handle_starttag(self, tag, attrs):
        self.tags.add(tag)


def check(root, sid):
    work = root / "source"
    work.mkdir()
    grant(work, sid)
    (work / name).write_text(source, encoding="utf-8")
    if run(work, sid, f"type {name} >nul") != 0:
        raise RuntimeError("Cannot read staged file")
    if name.endswith(".js") or name.endswith(".mjs"):
        shutil.copyfile(r"C:\Program Files\nodejs\node.exe", work / "node.exe")
        status = run(work, sid, f".\\node.exe --input-type=module --check <{name} 2>error.txt")
        if status:
            error = (work / "error.txt").read_text(errors="replace")
            if "SyntaxError" not in error:
                raise RuntimeError("Node checker unavailable")
            return next(line for line in error.splitlines() if "SyntaxError" in line)
    elif name == "index.html":
        parser = Markup()
        parser.feed(source)
        parser.close()
        if not {"html", "body", "title"} <= parser.tags or "</html>" not in source.lower():
            return "Include a complete HTML document with a title and body."
    elif "{" not in source or source.count("{") != source.count("}"):
        return "Include CSS rules with balanced braces."
    return ""


request = json.loads(sys.stdin.buffer.read())
name = request["file"]
source = request["source"]
if name not in ("app.js", "server.mjs", "index.html", "styles.css"):
    raise ValueError("Unknown file")
isolated(lambda root, sid: print(json.dumps(check(root, sid))))
