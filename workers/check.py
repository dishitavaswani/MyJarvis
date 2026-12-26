"""Parse a staged proposal without executing generated source."""
import json
import re
import posixpath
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
        self.refs = []

    def handle_starttag(self, tag, attrs):
        self.tags.add(tag)
        fields = dict(attrs)
        if tag == "script" and "src" in fields:
            self.refs.append(fields["src"])
        if tag == "link" and fields.get("rel") == "stylesheet":
            self.refs.append(fields.get("href"))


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


def build(root, sid, files):
    work = root / "site"
    work.mkdir()
    grant(work, sid)
    tools = Path(__file__).resolve().parents[1] / "node_modules"
    if not (tools / "@esbuild/win32-x64/esbuild.exe").exists():
        tools = tools.parent / "offline"
    shutil.copyfile(tools / "@esbuild/win32-x64/esbuild.exe", work / "compiler.exe")
    evidence = []
    outputs = {}
    allowed = r"(?:[A-Za-z][A-Za-z0-9_-]{0,31}/){0,3}[A-Za-z][A-Za-z0-9_-]{0,47}\.(?:m?js|html|css)"
    seen = set()
    for name in files:
        if name == "package.json":
            continue
        if (not re.fullmatch(allowed, name) or name.lower() in seen or
                re.search(r"(^|/)(con|prn|aux|nul|com\d|lpt\d|vendor|node_modules|dist|build)[./]", name, re.I)):
            return "Blocked unsafe build path"
        seen.add(name.lower())
    if "package.json" in files:
        manifest = json.loads(files["package.json"])
        if not isinstance(manifest, dict) or set(manifest) - {"name", "private", "version", "type", "description", "dependencies"}:
            return "Blocked package scripts or unsupported manifest fields"
        deps = manifest.get("dependencies", {})
        if deps != {}:
            if deps != {"lodash": "4.18.1"}:
                return "Outside dependency blocked. Offline catalog supports lodash 4.18.1 only."
            lib = tools / "lodash"
            if json.loads((lib / "package.json").read_bytes())["version"] != "4.18.1":
                raise RuntimeError("Unexpected dependency version")
            shutil.copyfile(lib / "lodash.min.js", work / "library")
            (work / "vendor").mkdir()
            if run(work, sid, r"copy /b library vendor\lodash.min.js >nul"):
                raise RuntimeError("Dependency installation failed")
            outputs["vendor/lodash.min.js"] = (work / "vendor/lodash.min.js").read_bytes()
            evidence.append("Installed lodash 4.18.1 offline in AppContainer")
    for name, source_text in files.items():
        if name == "package.json":
            continue
        (work / "input").write_bytes(source_text.encode())
        dest = work / name
        dest.parent.mkdir(parents=True, exist_ok=True)
        target = name.replace("/", "\\")
        if name.endswith(".html"):
            parser = Markup()
            parser.feed(source_text)
            parser.close()
            for ref in parser.refs:
                if not ref or posixpath.normpath(posixpath.join(posixpath.dirname(name), ref)) not in set(files) | set(outputs):
                    return "Missing or external script or stylesheet in " + name
            command = f"copy /b input {target} >nul"
        else:
            loader = "css" if name.endswith(".css") else "js"
            command = f".\\compiler.exe --loader={loader} --minify-whitespace <input >{target} 2>log"
        if run(work, sid, command):
            return "Isolated build failed for " + name
        outputs[name] = dest.read_bytes()
    if not seen:
        return "No web sources to build"
    evidence.append(f"Built {len(outputs)} static assets ({sum(map(len, outputs.values()))} bytes) in AppContainer")
    if request.get("browser"):
        return {"steps": evidence, "assets": {key: value.decode("utf8") for key, value in outputs.items()}}
    return evidence


request = json.loads(sys.stdin.buffer.read())
if "files" in request:
    isolated(lambda root, sid: print(json.dumps(build(root, sid, request["files"]))))
    sys.exit()
name = request["file"]
source = request["source"]
if name not in ("app.js", "server.mjs", "index.html", "styles.css"):
    raise ValueError("Unknown file")
isolated(lambda root, sid: print(json.dumps(check(root, sid))))
