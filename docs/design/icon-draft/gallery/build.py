# 아이콘 저장소(아티팩트) 데이터 만들기: block-icons/README.md 표 → data.js, 파일 목록 → files.txt
import re, json, os
ROOT = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.abspath(f'{ROOT}/../../../..')
BI = 'docs/design/user-art/block-icons'
rows = []
for l in open(f'{REPO}/{BI}/README.md', encoding='utf-8'):
    if not l.startswith('| `'): continue
    c = [x.strip() for x in l.strip().strip('|').split(' | ')]
    files = re.findall(r'`([^`]+\.png)`', c[0])
    use = re.sub(r'\*\*|`', '', c[2]); date = re.sub(r'\s.*', '', c[3]); quote = re.findall(r'"([^"]+)"', c[3])
    how = re.sub(r'`', '', c[4]) if len(c) > 4 else ''
    for f in files:
        if f.startswith('block-frame'): g = 'frame'
        elif 'thunder' in f: g = 'thunder'
        elif 'fire' in f: g = 'fire'
        elif f == 'niebla.png' or 'water' in f: g = 'water'
        elif 'earth' in f: g = 'earth'
        elif 'blood' in f: g = 'blood'
        elif 'poison' in f: g = 'poison'
        else: g = 'basic'
        rows.append(dict(file=f, src=f'icons/{f}', group=g, use=use, date=date, quote=quote[0] if quote else '', how=how))
# 시안(아직 확정 아님): docs/design/icon-draft/<속성>/icons.json + png/
for el in ['earth', 'fire', 'water', 'blood', 'poison', 'hidden-a', 'hidden-b', 'food']:
    j = f'{REPO}/docs/design/icon-draft/{el}/icons.json'
    if not os.path.exists(j): continue
    for it in json.load(open(j, encoding='utf-8')):
        rows.append(dict(file=f"{it['id']}.png", src=f"draft/{el}/{it['id']}.png", group='draft-' + el,
                         use=it.get('name', '') + (' — ' + it['note'] if it.get('note') else ''), date='', quote='', how=it.get('fx', ''),
                         path=f"docs/design/icon-draft/{el}/png/{it['id']}.png"))
        g = f"{REPO}/docs/design/icon-draft/{el}/gif/{it['id']}.gif"
        if os.path.exists(g): rows[-1]['anim'] = f"draft/{el}/{it['id']}.gif"; rows[-1]['animPath'] = g
open(f'{ROOT}/data.js', 'w', encoding='utf-8').write('window.ICONS=' + json.dumps(rows, ensure_ascii=False, indent=0) + ';\n')
with open(f'{ROOT}/files.txt', 'w') as fo:
    for r in rows:
        fo.write(r['src'] + '\t' + os.path.join(REPO, r.get('path', f"{BI}/{r['file']}")) + '\n')
        if r.get('anim'): fo.write(r['anim'] + '\t' + r['animPath'] + '\n')
print(len(rows), {g: sum(r['group'] == g for r in rows) for g in sorted({r['group'] for r in rows})})
