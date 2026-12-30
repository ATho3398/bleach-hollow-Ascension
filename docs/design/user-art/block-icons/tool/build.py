# 블록 아이콘 배치 도구(아티팩트 H6gv6opJ5fjwwDzP1DEHvT) 데이터: 그린 아이콘 전부(확정 + 시안) → icons.js, 게임 블록 목록 → blocks.js,
# 올릴 파일 목록 → files.txt(as \t 실제 경로). 사용자 2026-12-22 "아이콘 툴 … 저장시켜서 내가 넣고싶은거에 넣을 수 있게해".
import json, os, re
T = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.abspath(f'{T}/../../../../..')
BI = f'{REPO}/docs/design/user-art/block-icons'; DR = f'{REPO}/docs/design/icon-draft'
G = {'thunder': '뇌', 'fire': '불', 'water': '물', 'earth': '흙', 'blood': '혈', 'poison': '독', 'basic': '기본'}
icons, files = [], []
# 확정: README 표 순서, id = 파일 이름(옛 저장 값이 그대로 이어지게)
for l in open(f'{BI}/README.md', encoding='utf-8'):
    if not l.startswith('| `'): continue
    c = [x.strip() for x in l.strip().strip('|').split(' | ')]
    for f in re.findall(r'`([^`]+\.png)`', c[0]):
        if f.startswith('block-frame'): continue
        i = f[:-4]; use = re.sub(r'\*\*|`', '', c[2]).split(' — ')[0]
        g = next((k for k in ['thunder', 'fire', 'water', 'earth', 'blood', 'poison'] if k in i), 'basic')
        if i == 'niebla': g = 'water'
        icons.append(dict(id=i, name=use[:40], group=f'확정 · {G[g]}', src=f'icons/{f}')); files.append((f'icons/{f}', f'{BI}/{f}'))
# 시안: icon-draft/<폴더>/icons.json
for d, label in [('thunder', None), ('earth', '시안 · 흙'), ('fire', '시안 · 불'), ('water', '시안 · 물'), ('blood', '시안 · 혈'), ('poison', '시안 · 독'),
                 ('hidden-a', '시안 · 히든 ① 각성·폭주·절제·안정'), ('hidden-b', '시안 · 히든 ② 사냥꾼·실패·4속성·허무')]:
    if not label or not os.path.exists(f'{DR}/{d}/icons.json'): continue
    for it in json.load(open(f'{DR}/{d}/icons.json', encoding='utf-8')):
        p = f'{DR}/{d}/png/{it["id"]}.png'
        if not os.path.exists(p): continue
        icons.append(dict(id=f'{d}:{it["id"]}', name=it.get('name', it['id'])[:40], group=label, src=f'draft/{d}/{it["id"]}.png')); files.append((f'draft/{d}/{it["id"]}.png', p))
# 게임 블록(넣을 자리): key 는 게임 데이터 이름 그대로
D = f'{REPO}/src/data'; FAC = [('hollow', '호로'), ('shinigami', '사신')]
EL = {'normal': '노멀', 'water': '물', 'fire': '불', 'earth': '흙', 'thunder': '뇌', 'blood': '혈', 'poison': '독', 'kyo': '허', 'prism': '무지개'}
blocks = []
for e in ['water', 'fire', 'earth', 'thunder', 'blood', 'poison', 'kyo']:
    blocks.append(dict(key=f'element:{e}', label=f'{EL[e]} 속성 표시 아이콘', group='속성 표시', el=e))
for t in json.load(open(f'{D}/traits/traits.json', encoding='utf-8')):
    if not str(t.get('id', '')).startswith('t-'): continue
    e = t['id'].split('-')[1]; n = t['name']
    for f, fn in FAC:
        blocks.append(dict(key=f'trait:{t["id"]}:{f}', label=f'[{fn}] {n.get(f) or n.get("*")}', group=f'기본 블록 · {EL.get(e, e)}', el=e if e in EL and e != 'prism' else 'white'))
pb = json.load(open(f'{D}/evolution/physBlocks.json', encoding='utf-8'))['elements']
for e, v in pb.items():
    for f, fn in FAC:
        n = v['block']['name']; blocks.append(dict(key=f'phys:{e}:{f}', label=f'[{fn}] {n.get(f) or n.get("*")}', group=f'물공 블록 · {EL.get(e, e)}', el=e))
fb = json.load(open(f'{D}/evolution/formBlocks.json', encoding='utf-8'))['names']
HN = {'fail': '실패형', 'complete': '4속성형', 'awakened': '각성형', 'frenzy': '폭주형', 'restraint': '절제형', 'stable': '안정형', 'hunter': '사냥꾼', 'void': '허무형'}
def grp(form):
    p = form.split(':')
    if p[0] == 'h4' and p[1] == 'fusion': return '합성 진화 블록', 'white'
    if p[0] == 'h4': return f'히든 진화체 · {HN.get(p[1], p[1])}', 'white'
    return f'진화체 블록 · {EL.get(p[1], p[1])}', p[1] if p[1] in EL else 'white'
for form, v in fb.items():
    if not isinstance(v, dict): continue
    g, e = grp(form)
    for f, fn in FAC:
        n = v.get(f) or v.get('*')
        if n: blocks.append(dict(key=f'form:{form}:{f}', label=f'[{fn}] {n}', group=g, el=e))
rel = json.load(open(f'{D}/evolution/releases.json', encoding='utf-8'))['forms']
for form, v in rel.items():
    g, e = grp(form); g = g.replace('블록', '').replace('진화체 · ', '해방 · ').strip() if form.startswith('t4') else g
    for f, fn in FAC:
        r = v.get(f)
        if isinstance(r, dict) and r.get('name'):
            blocks.append(dict(key=f'release:{form}:{f}', label=f'[{fn}] 해방 {r["name"]}' + (f' (만해 {r["final"]})' if r.get('final') else ''), group=g if form.startswith('h4') else f'해방 · {EL.get(form.split(":")[1], form)}', el=e))
open(f'{T}/icons.js', 'w', encoding='utf-8').write('window.ICONS=' + json.dumps(icons, ensure_ascii=False) + ';\n')
open(f'{T}/blocks.js', 'w', encoding='utf-8').write('window.BLOCKS=' + json.dumps(blocks, ensure_ascii=False) + ';\n')
with open(f'{T}/files.txt', 'w') as fo:
    for a, p in files: fo.write(f'{a}\t{p}\n')
print(len(icons), 'icons', len(blocks), 'blocks', sorted({b['group'] for b in blocks}))
