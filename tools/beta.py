"""Put a version of the game on the beta site, docs/beta/, beside the live game.

    python3 tools/beta.py REF "What to test"

Takes docs/ as it is at REF (a branch or commit), marks it as the beta and replaces docs/beta/ with it.
The live game is not touched. The beta keeps its own settings, drawings and friend groups.
"""
import hashlib, html, io, pathlib, shutil, subprocess, sys, tarfile

if len(sys.argv) != 3: sys.exit(__doc__)
ref, note = sys.argv[1], html.escape(sys.argv[2])
root = pathlib.Path(__file__).resolve().parent.parent; out = root / 'docs' / 'beta'
git = lambda *a: subprocess.run(['git', '-C', str(root), *a], check=True, capture_output=True).stdout
sha = git('rev-parse', '--short', ref + '^{commit}').decode().strip()
files = {}
with tarfile.open(fileobj=io.BytesIO(git('archive', ref, 'docs'))) as t:
    for m in t.getmembers():
        name = m.name.removeprefix('docs/')
        if m.isfile() and not name.startswith('beta/') and name != '.nojekyll': files[name] = t.extractfile(m).read()

def swap(name, *pairs):
    s = files[name].decode()
    for old, new in pairs:
        if old not in s: sys.exit(f'{name}: cannot find {old!r}')  # the game changed: better to stop than to publish a beta that shares things with the live game
        s = s.replace(old, new)
    files[name] = s.encode()

noindex = '<meta name="robots" content="noindex">'
old = files['index.html'].decode().split('style.css?v=')[1].split('"')[0]
swap('js/main.js', ("'alpine2.'", "'alpine2beta.'"))
swap('js/link.js', ('oak9948/alpine-meadows-ski', 'oak9948/alpine-meadows-ski/beta'))
swap('draw.html', ("'alpine.fixes'", "'alpinebeta.fixes'"), ('<title>', noindex + '\n<title>Beta: '), ('<h1>Fix the map</h1>', '<h1>Fix the map (beta)</h1>'))
swap('index.html', ('<title>', noindex + '\n<title>Beta: '), ('<p>Ski simulation</p>', f'<p>Beta {sha}. To test: {note}</p><p><a href="../">Go to the normal game</a></p>'))
ver = hashlib.sha256(b''.join(k.encode() + files[k] for k in sorted(files))).hexdigest()[:8]  # new files get a new address, so browsers fetch them
swap('index.html', (f'?v={old}', f'?v=b{ver}'))

shutil.rmtree(out, ignore_errors=True)
for name, data in files.items():
    p = out / name; p.parent.mkdir(parents=True, exist_ok=True); p.write_bytes(data)
print(f'docs/beta is {sha}, {len(files)} files, v=b{ver}')
