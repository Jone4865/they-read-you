import base64, hashlib, json, pathlib, re, sys
d = pathlib.Path(__file__).parent
res = json.loads((d / 'results.json').read_text())
# every batch of bench.js, the first one always. A test run is kept with the fingerprint of the version it measured (the same as code() in bench.js)
logs = [json.loads((d / f).read_text()) for f in ('bench-log.json', 'bench-log-2.json') if (d / f).exists()]
now = hashlib.sha256(re.sub(r'''(madeWith|date|person): *('[^'\n]*'|"[^"\n]*")''', r"\1: ''", (d / 'analyst.js').read_text()).encode()).hexdigest()[:16]
batches = [[{k: f[k] for k in ('run', 'calls', 'house', 'second', 'analyst')} for f in log['finals'] if 'second' in f] for log in logs]
log = json.loads((d / 'jetbrains.json').read_text())  # work that was really done in JetBrains tools. While it is empty, nothing shows on the screen
(d / 'results.js').write_text('window.RESULTS = ' + json.dumps(res) + ';\nwindow.JETBRAINS = ' + json.dumps(log) + ';\nwindow.BENCH = ' + json.dumps({'now': now, 'batches': batches}) + ';\n')
html = (d / 'index.html').read_text()
html = html.replace('<link rel="stylesheet" href="style.css">', '<style>\n' + (d / 'style.css').read_text() + '</style>')
for name in re.findall(r'<script src="([^"]+)"></script>', html):  # in the order index.html lists them
    if name == 'booth.js':  # stays a file of its own next to dist.html, so booth staff can change its one line. Without it the game uses its own words
        continue
    js = (d / name).read_text().replace('</script', '<\\/script')
    html = html.replace('<script src="%s"></script>' % name, '<script>\n' + js + '</script>')
# the pictures go in only when all four are there, because the crowd has to be the same people in each
names = ['behind', 'wait', 'laugh', 'cheer']
have = {n: d / 'art' / (n + '.jpg') for n in names if (d / 'art' / (n + '.jpg')).exists()}
use = len(have) == 4
if use:
    art = {n: 'data:image/jpeg;base64,' + base64.b64encode(f.read_bytes()).decode() for n, f in have.items()}
    if (d / 'art' / 'fan.webp').exists():  # only the fan, cut out, laid over the lit screen
        art['fan'] = 'data:image/webp;base64,' + base64.b64encode((d / 'art' / 'fan.webp').read_bytes()).decode()
    more = {'shake': 'behind-laugh.jpg', 'arms': 'behind-arms.jpg', 'fists': 'arms-front.webp'}  # the crowd from behind, laughing and with arms up. fists: only the fists that reach over the screen
    if all((d / 'art' / f).exists() for f in more.values()):
        for k, f in more.items():
            art[k] = 'data:image/%s;base64,' % ('webp' if f.endswith('webp') else 'jpeg') + base64.b64encode((d / 'art' / f).read_bytes()).decode()
    # peek and hold differ from behind.jpg only at the fan, so only that piece is stored
    told = 'told.jpg' if (d / 'art' / 'told.jpg').exists() else 'told.webp'  # a jpg is used first if there is one
    more = {'told': told, 'peek': 'peek.webp', 'peekCut': 'peek-cut.webp', 'hold': 'hold.webp', 'holdCut': 'hold-cut.webp'}
    if all((d / 'art' / f).exists() for f in more.values()):
        for k, f in more.items():
            art[k] = 'data:image/%s;base64,' % ('webp' if f.endswith('webp') else 'jpeg') + base64.b64encode((d / 'art' / f).read_bytes()).decode()
    html = html.replace('<script>', '<script>window.ART = ' + json.dumps(art) + ';</script>\n<script>', 1)
print('pictures', sorted(have), 'in' if use else 'left out, all four are needed')
out = d / 'dist.html'
out.write_text(html)
print(out, out.stat().st_size, 'bytes')
