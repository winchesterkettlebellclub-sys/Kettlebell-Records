#!/usr/bin/env python3
"""Federation rank tables -> data/ranks.json for rankings.html.

Sources (in ranks-src/): iukl.xls (IUKL Sport-ranks-2026), wksf-*.pdf with their text (pdftotext -layout wksf-X.pdf),
ikmf.xlsx (IKMF ranks / reps / weight equivalents: the points thresholds are used), iko.pdf + iko.txt (pdftotext -layout).
IKO's double half snatch page is a picture: its 10-minute open values are typed in below.
Run:  python3 scripts/build_ranks.py      (writes data/ranks.json)

Every table:  fed, lift, dur, g (F/M), age (Open | V1 | V2 | Youth), unit (reps | bpts | ikmf),
              kb + nb (bell and number of bells; for IKMF points tables: kbs = list of usable bells),
              sw (one | multi hand switch), classes [{lo, hi, label}], ranks [names], v [[class][rank]]
"""
import json, os, re, sys
import openpyxl, xlrd

SRC = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'ranks-src')
T, NOTES = [], []

def cls_from_label(s):
    """'63', '58+', 'over 87', 'Under 75kg', '75-85kg', '70kg / -77kg', '-70kg', 'Over 91kg'."""
    t = str(s).lower().replace('kg', '').replace(' ', '').replace('uu', 'u').replace('0ver', 'over')
    t = re.sub(r'^7575', '75', t)
    m = re.fullmatch(r'(?:over|\+)(\d+)|(\d+)\+', t)
    if m: n = int(m.group(1) or m.group(2)); return {'lo': n, 'hi': None, 'label': f'+{n}'}
    m = re.fullmatch(r'(?:under|-)(\d+)', t)
    if m: n = int(m.group(1)); return {'lo': None, 'hi': n, 'label': f'-{n}'}
    m = re.fullmatch(r'(\d+)(?:-|/-)(\d+)', t)
    if m: return {'lo': int(m.group(1)), 'hi': int(m.group(2)), 'label': f'{m.group(1)}–{m.group(2)}'}
    m = re.fullmatch(r'(\d+)', t)
    if m: n = int(m.group(1)); return {'lo': None, 'hi': n, 'label': f'-{n}'}
    raise ValueError(s)

def chain(classes):
    """Give each class its lower bound from the class below it."""
    prev = None
    for c in classes:
        if c['lo'] is None and prev is not None: c['lo'] = prev
        if c['hi'] is not None: prev = c['hi']
    return classes

def add(**t):
    # an open-ended class part-way down the list (IUKL amateur 78+ men, 63+/68+ women) belongs to the
    # junior/old class system: keep only the last open-ended class
    keep = [i for i, c in enumerate(t['classes']) if c['hi'] is not None or i == len(t['classes']) - 1]
    if len(keep) < len(t['classes']):
        NOTES.append(f"{t['fed']} {t['lift']} {t['dur']} {t['g']} {t.get('kb')}kg: dropped mid-table classes {[t['classes'][i]['label'] for i in range(len(t['classes'])) if i not in keep]}")
        t['classes'] = [t['classes'][i] for i in keep]; t['v'] = [t['v'][i] for i in keep]
    t['classes'] = chain(t['classes']); T.append(t)

# ---------------------------------------------------------------- IUKL
def iukl():
    b = xlrd.open_workbook(os.path.join(SRC, 'iukl.xls'))
    RANKS = ['MSIC', 'MS', 'CMS', 'Rank 1', 'Rank 2', 'Rank 3']   # I-III PROFI, I-III AMAT
    YR = ['Youth 1', 'Youth 2', 'Youth 3']
    LIFT = {'biathlon': ('BI', 10, 'bpts'), 'long cycle': ('LC', 10, 'reps'), 'snatch12': ('SN', 12, 'reps'),
            'snatch': ('SN', 10, 'reps'), 'jerk': ('J', 10, 'reps')}
    for sh, g, bells in (('MALE', 'M', (32, 24, 16)), ('FEMALE', 'F', (24, 16, 12))):
        s = b.sheet_by_name(sh)
        groups = {}
        for i in range(35, s.nrows):
            name = str(s.cell_value(i, 1)).strip().lower()
            m = re.match(r'(biathlon|long cycle|snatch12|snatch|jerk)\s*-\s*weight category\s*(\d+\+?)\s*kg', name)
            if not m: continue
            vals = [s.cell_value(i, j) for j in range(3, 12)]
            vals = [float(v) if v not in ('', None) else None for v in vals]
            groups.setdefault(m.group(1), []).append((m.group(2), vals))
        for key, rows in groups.items():
            code, dur, unit = LIFT[key]
            for part, cols, ranks, kb, age in (('adult', range(0, 6), RANKS, None, 'Open'), ('youth', range(6, 9), YR, bells[2], 'Youth')):
                use = [(c, [r[1][k] for k in cols]) for r in rows for c in [r[0]] if any(r[1][k] for k in cols)]
                if not use: continue
                if part == 'adult':
                    # professional ranks on the heavy bell, amateur classes on the middle bell: two tables
                    for sub, idx, kbx in (('pro', range(0, 3), bells[0]), ('am', range(3, 6), bells[1])):
                        u = [(c, [v[k] for k in idx]) for c, v in use if any(v[k] for k in idx)]
                        if not u: continue
                        add(fed='IUKL', lift=code, dur=dur, g=g, age='Open', unit=unit, kb=kbx, nb=1 if code == 'SN' else 2,
                            sw='multi' if dur == 12 else 'one', classes=[cls_from_label(c) for c, _ in u],
                            ranks=[RANKS[k] for k in idx], v=[fix(vv) for _, vv in u])
                else:
                    add(fed='IUKL', lift=code, dur=dur, g=g, age='Youth', unit=unit, kb=kb, nb=1 if code == 'SN' else 2,
                        sw='multi' if dur == 12 else 'one', classes=[cls_from_label(c) for c, _ in use], ranks=YR,
                        v=[fix(vv) for _, vv in use])

def fix(vals):
    out = []
    for i, v in enumerate(vals):
        if v is not None and i and out[0] and v > out[0] * 3:     # 1485 typed for 148.5
            NOTES.append(f'IUKL value {v} read as {v / 10}'); v = v / 10
        out.append(round(v, 2) if v is not None else None)
    return out

# ---------------------------------------------------------------- WKSF
def wksf():
    # colours = bell: red 32, green 24, purple 20, yellow 16
    BELLS = {('M', 'any'): (32, 24), ('F', 'LONG CYCLE 10'): (20, 16), ('F', 'BIATHLON 10'): (20, 16),
             ('F', '10-12'): (24, 16), ('F', '30-60'): (20, 16)}
    LIFTS = {"LONG CYCLE 10'": ('LC', 10), "BIATHLON 10'": ('BI', 10), "SNATCH 12'": ('SN', 12), "ONE ARM LONG CYCLE 10'": ('OALC', 10),
             "SNATCH 10'": ('SN', 10), "LONG CYCLE 30'": ('OALC', 30), "JERK 30'": ('OAJ', 30), "SNATCH 30'": ('SN', 30),
             "LONG CYCLE 60'": ('OALC', 60), "JERK 60'": ('OAJ', 60)}
    for f in ('Men-10-12', 'Men-30-60', 'Women-10-12', 'Women-30-60'):
        g = 'M' if f.startswith('Men') else 'F'
        cur, rows = None, []
        def flush():
            if not cur or not rows: return
            code, dur = LIFTS[cur]
            if g == 'M': heavy, light = 32, 24
            elif cur in ("LONG CYCLE 10'", "BIATHLON 10'"): heavy, light = 20, 16
            elif f.endswith('10-12'): heavy, light = 24, 16
            else: heavy, light = 20, 16
            classes = [cls_from_label(c) for c, _ in rows]
            nb = 2 if code in ('LC', 'J', 'BI') else 1
            unit = 'bpts' if code == 'BI' else 'reps'
            sw = 'one' if dur == 10 else 'multi'
            add(fed='WKSF', lift=code, dur=dur, g=g, age='Open', unit=unit, kb=heavy, nb=nb, sw=sw, classes=[dict(c) for c in classes],
                ranks=['MSIC', 'MS', 'CMS', 'Rank 1', 'Rank 2', 'Rank 3'], v=[v[:6] for _, v in rows], fedrank=['MSEC', 'MS', 'CMS', '1', '2', '3'])
            add(fed='WKSF', lift=code, dur=dur, g=g, age='Open', unit=unit, kb=light, nb=nb, sw=sw, classes=[dict(c) for c in classes],
                ranks=['CMS', 'Rank 1', 'Rank 2', 'Rank 3'], v=[v[6:] for _, v in rows], fedrank=['CMS', '1', '2', '3'])
        for line in open(os.path.join(SRC, f'wksf-{f}.txt'), encoding='utf-8'):
            m = re.search(r"((?:ONE ARM )?(?:LONG CYCLE|BIATHLON|SNATCH|JERK) \d+')\s*-\s*(?:MEN|WOMEN)", line)
            if m:
                flush(); cur, rows = m.group(1), []; continue
            m = re.match(r'\s*(over \d+|\d+)\s+((?:\d+\s+){9}\d+)\s*$', line)
            if m and cur: rows.append((m.group(1), [int(x) for x in m.group(2).split()]))
        flush()

# ---------------------------------------------------------------- IKMF (points)
IKMF_BELLS = {('M', 60): list(range(18, 33, 2)), ('M', 30): list(range(20, 41, 2)), ('F', 60): list(range(12, 25, 2)),
              ('F', 30): list(range(12, 29, 2))}
def rank_age(label):
    t = label.upper().replace('MATIONAL', 'NATIONAL')
    r = 'MSWC' if t.startswith('MSWC') else 'MS' if t.startswith('MS') else 'CMS' if t.startswith('CMS') else 'National' if 'NATIONAL' in t else None
    if 'V1' in t or 'VETERAN 1' in t or 'VÉTÉRAN 1' in t: a = 'V1'
    elif 'V2' in t or 'VETERAN 2' in t or 'VÉTÉRAN 2' in t: a = 'V2'
    elif '(40-49)' in t: a = 'V1'
    elif '(50-59)' in t: a = 'V2'
    else: a = None
    return r, a

def ikmf():
    wb = openpyxl.load_workbook(os.path.join(SRC, 'ikmf.xlsx'), data_only=True)
    LMAP = {'JERK': 'OAJ', 'LONG CYCLE': 'OALC', 'HALF SNATCH': 'OAHS', 'SNATCH': 'SN',
            'DOUBLE JERK': 'J', 'DOUBLE LONG CYCLE': 'LC', 'DOUBLE LONG CYLE': 'LC', 'DOUBLE HALF SNATCH': 'DHS'}
    ORDER = ['MSWC', 'MS', 'CMS', 'National']
    for name in wb.sheetnames:
        ws = wb[name]; g = 'F' if 'WOMEN' in name.upper() else 'M'
        if 'Marathon' in name or 'Maratho' in name or 'Double KB' in name:
            dur = 60 if name.endswith('Marathon') and 'Half' not in name else 30
            rows = list(ws.iter_rows(values_only=True))
            i = 0
            while i < len(rows):
                a = rows[i][0]
                m = re.match(r'\s*(DOUBLE (?:JERK|LONG CYC?LE|HALF SNATCH)|JERK|LONG CYCLE|HALF SNATCH|SNATCH)\s*(?:\d+MIN)?\s*[,/]?\s*(OPEN|VETERAN)', str(a or '').upper())
                if not m: i += 1; continue
                lift = LMAP[m.group(1).strip()]; div = m.group(2)
                hdr = rows[i]
                cols = [(j, cls_from_label(c)) for j, c in enumerate(hdr) if j and isinstance(c, str) and re.search(r'under|over|\d+\s*-\s*\d+', c.lower())]
                data = {}
                j = i + 1
                while j < len(rows) and rows[j][0] and not re.match(r'\s*(DOUBLE|JERK|LONG|HALF|SNATCH)', str(rows[j][0]).upper()):
                    r, ag = rank_age(str(rows[j][0]))
                    if r:
                        for agx in ([ag] if ag else (['Open'] if div == 'OPEN' else ['V1', 'V2'])):
                            data.setdefault(agx, {})[r] = [float(rows[j][c]) for c, _ in cols]
                    j += 1
                for ag, d in data.items():
                    rk = [r for r in ORDER if r in d]
                    kbs = [16, 18, 20, 22, 24] if g == 'M' and 'Double' in name else [12, 14, 16, 18, 20] if 'Double' in name else IKMF_BELLS[(g, dur)]
                    add(fed='IKMF', lift=lift, dur=dur, g=g, age=ag, unit='ikmf', kbs=kbs, nb=2 if lift in ('J', 'LC', 'DHS') else 1, sw='multi',
                        classes=[dict(c) for _, c in cols], ranks=rk, v=[[round(d[r][k], 2) for r in rk] for k in range(len(cols))])
                i = j
        elif 'Games' in name:
            rows = list(ws.iter_rows(values_only=True))
            for i, r in enumerate(rows):
                a = str(r[0] or '')
                title = ' '.join(str(x) for x in r if x is not None)
                m = re.search(r'New RANK (Double Half Snatch|Double Strict Push Press|Double Long Cycle strict push press)', title, re.I)
                if m and i + 1 < len(rows) and str(rows[i + 1][0] or '').lower().startswith('body'):
                    lift = {'double half snatch': 'DHS', 'double strict push press': 'DSPP', 'double long cycle strict push press': 'LCPP'}[m.group(1).lower()]
                    ag = 'V1' if re.search(r'v[ée]t[ée]ran 1', title, re.I) else 'V2' if re.search(r'v[ée]t[ée]ran 2', title, re.I) else 'Open'
                    kb = int(re.search(r'2x(\d+)', title, re.I).group(1))
                    hdr = rows[i + 1]
                    cols = [(j, cls_from_label(c)) for j, c in enumerate(hdr[:6]) if j and c]
                    d = {}
                    for k in range(i + 2, i + 6):
                        rk, _ = rank_age(str(rows[k][0])); d[rk] = [float(rows[k][c]) for c, _ in cols]
                    rk = [x for x in ORDER if x in d]
                    add(fed='IKMF', lift=lift, dur=10, g=g, age=ag, unit='reps', kb=kb, nb=2, sw='one',
                        classes=[c for _, c in cols], ranks=rk, v=[[d[x][q] for x in rk] for q in range(len(cols))], games=True)
                m = re.match(r'\s*(JERK|LONG CYCLE|HALF SNATCH|HHALF SNATCH)\s*(?:/\s*)?(?:JERK\s*/\s*)?(Open|Veteran)', a.replace('JERK /       JERK', 'JERK').replace('JERK     JERK', 'JERK'), re.I)
                if m and r[1] and 'under' in str(r[1]).lower():
                    lift = {'JERK': 'OAJ', 'LONG CYCLE': 'OALC', 'HALF SNATCH': 'OAHS', 'HHALF SNATCH': 'OAHS'}[m.group(1).upper()]
                    ag = 'Open' if m.group(2).lower() == 'open' else 'Vet'
                    if 'HHALF' in a.upper(): ag = 'Vet'          # 'HHALF SNATCH / Open Dicision' sits in the veteran block
                    cols = [(j, cls_from_label(c)) for j, c in enumerate(r[1:4], 1)]
                    d = {}
                    for k in range(i + 1, i + 5):
                        rk, _ = rank_age(str(rows[k][0]).strip()); d[rk] = [float(rows[k][c]) for c, _ in cols]
                    rk = [x for x in ORDER if x in d]
                    for agx in (['Open'] if ag == 'Open' else ['V1', 'V2']):
                        add(fed='IKMF', lift=lift, dur=10, g=g, age=agx, unit='reps', kb=40 if g == 'M' else 28, nb=1, sw='multi',
                            classes=[c for _, c in cols], ranks=rk, v=[[d[x][q] for x in rk] for q in range(len(cols))], games=True)
                m = re.match(r'\s*(Open class|V[ée]t[ée]ran (\d))', a, re.I)
                if m and i + 1 < len(rows) and str(rows[i + 1][0] or '').strip().lower().startswith('body weight') and 'pts' in str(rows[i + 2][1]):
                    ag = 'Open' if 'open' in a.lower() else f'V{m.group(2)}'
                    hdr = rows[i + 1]
                    cols = [(j, cls_from_label(c)) for j, c in enumerate(hdr[1:4], 1)]
                    d = {}
                    for k in range(i + 2, i + 6):
                        rk, _ = rank_age(str(rows[k][0]))
                        d[rk] = [float(str(rows[k][c]).replace('pts', '').replace(',', '.')) for c, _ in cols]
                    rk = [x for x in ORDER if x in d]
                    add(fed='IKMF', lift='SN', dur=12, g=g, age=ag, unit='ikmf', kbs=list(range(12, 33, 2)) if g == 'M' else list(range(8, 25, 2)), nb=1, sw='multi',
                        classes=[c for _, c in cols], ranks=rk, v=[[d[x][q] for x in rk] for q in range(len(cols))], military=True)
        elif 'Pentathlon' in name:
            rows = list(ws.iter_rows(values_only=True))
            for i, r in enumerate(rows):
                if str(r[0] or '').startswith('RANK'):
                    ag = {'Open Class': 'Open', 'Vétéran 1': 'V1', 'Vétéran 2': 'V2'}[str(r[1]).strip()]
                    two = '2' in str(r[3])
                    lift = 'DPEN' if two else 'PEN'
                    hdr = rows[i + 1]
                    num = lambda x: float(str(x).replace('pts', '').strip())
                    if not two:   # classes down the side, ranks across (low to high)
                        classes, v = [], []
                        for k in range(i + 2, i + 5):
                            classes.append(cls_from_label(rows[k][0])); v.append([num(rows[k][c]) for c in (4, 3, 2, 1)])
                    else:
                        cols = [(j, cls_from_label(c)) for j, c in enumerate(hdr[1:6], 1)]
                        d = {}
                        for k in range(i + 2, i + 6):
                            rk, _ = rank_age(str(rows[k][0])); d[rk] = [num(rows[k][c]) for c, _ in cols]
                        classes = [c for _, c in cols]; v = [[d[x][q] for x in ORDER] for q in range(len(cols))]
                    add(fed='IKMF', lift=lift, dur=None, g='M' if 'Men' in name else 'F', age=ag, unit='pen', kb=None, nb=2 if two else 1,
                        sw='-', classes=classes, ranks=ORDER, v=v)

from collections import Counter
iukl(); wksf(); ikmf()

# ---------------------------------------------------------------- IKO (2024 tables)
IKO_F = ['52', '57', '61', '66', '70', '74', '80', '80+']          # women's classes
IKO_M = ['61', '66', '70', '74', '80', '84', '89', '93', '102', '102+']
IKO_ROWS = ['52', '57', '61', '66', '70', '74', '80', 'S', '89', '93', '102', '102+']   # S = shared 80+ (women) / 84 (men) row
def iko_tables(rows, lift, dur, groups, age):
    """groups: [(ranks, menkb, womenkb)], columns in order across the row."""
    for g, names in (('F', IKO_F), ('M', IKO_M)):
        pos = 0
        for ranks, mkb, fkb in groups:
            kb = mkb if g == 'M' else fkb
            classes, v = [], []
            for nm in names:
                key = 'S' if nm in ('80+', '84') else nm
                classes.append(cls_from_label(nm)); v.append(rows[key][pos:pos + len(ranks)])
            add(fed='IKO', lift=lift, dur=dur, g=g, age=age, unit='bpts' if lift == 'BI' else 'reps', kb=kb,
                nb=1 if lift == 'SN' else 2, sw='one', classes=classes, ranks=ranks, v=v)
            pos += len(ranks)

def iko():
    pages = open(os.path.join(SRC, 'iko.txt'), encoding='utf-8').read().split('\f')
    OPEN10 = [(['MSIC', 'MS', 'CMS', 'Rank 1'], 32, 24), (['CMS', 'Rank 1', 'Rank 2', 'Rank 3'], 28, 20),
              (['CMS', 'Rank 1', 'Rank 2', 'Rank 3'], 24, 16), (['Rank 1', 'Rank 2', 'Rank 3'], 20, 12), (['Rank 1', 'Rank 2', 'Rank 3'], 16, 8)]
    OPEN5 = [(['CMS', 'Rank 1', 'Rank 2', 'Rank 3'], 32, 24)] + OPEN10[1:]
    LEG = [(['MS', 'CMS', 'Rank 1', 'Rank 2', 'Rank 3'], 24, 16), (['CMS', 'Rank 1', 'Rank 2', 'Rank 3'], 20, 12),
           (['CMS', 'Rank 1', 'Rank 2', 'Rank 3'], 16, 8)]
    LEG60 = [(['Rank 1', 'Rank 2', 'Rank 3'], 12, 6)]
    LIFTS = ['LC', 'J', 'SN', 'BI', 'TRI']
    for p, (dur, layout) in enumerate([(10, 'open'), (5, 'open5'), (10, 'legends')]):
        blocks, cur = [], None
        for line in pages[p].splitlines():
            if 'Bodyweight class' in line:
                cur = {}; blocks.append(cur); continue
            if cur is None: continue
            nums = re.findall(r'(?<![\d.])\d+\+?(?![\d.])', line)
            nums = [x for x in nums if not x.endswith('+')]
            want = 16 if layout == 'legends' else 18
            if len(nums) == want + 2: nums = nums[2:]           # drop kg and lb
            nums = [int(x) for x in nums]
            if len(nums) >= 12:                                   # value rows come in class order
                cur[IKO_ROWS[len(cur)]] = nums
        for bi, rows in enumerate(blocks[:5]):
            lift = LIFTS[bi]
            if lift == 'TRI': continue
            assert len(rows) == 12, (p, lift, sorted(rows))
            if layout == 'legends':
                iko_tables({k: v[:13] for k, v in rows.items()}, lift, dur, LEG, 'L50')
                iko_tables({k: v[13:] for k, v in rows.items()}, lift, dur, LEG60, 'L60')
            else:
                iko_tables(rows, lift, dur, OPEN10 if layout == 'open' else OPEN5, 'Open')
    # Double half snatch, 10 minutes, open age (page 5 is a picture: values typed from it)
    D = {'52': [26,20,16,12,32,23,18,14,48,35,29,24,50,41,32,66,52,38], '57': [30,23,18,14,35,25,20,15,55,39,32,26,53,44,34,71,56,42],
         '61': [34,26,20,16,38,27,22,17,59,43,35,28,57,47,37,76,60,47], '66': [38,29,22,18,41,30,24,19,63,47,38,30,62,51,41,80,65,52],
         '70': [44,32,24,20,45,33,26,21,67,51,41,32,67,55,44,85,70,56], '74': [48,35,26,22,49,36,29,23,71,55,45,34,72,59,48,90,74,61],
         '80': [51,38,28,24,53,39,32,25,75,59,49,37,77,64,52,95,79,66], 'S': [54,41,30,26,57,42,34,26,79,63,52,40,82,68,56,100,84,70],
         '89': [56,43,32,27,60,45,36,27,83,66,55,42,86,72,59,104,89,74], '93': [58,45,34,28,63,48,38,28,87,69,57,44,89,75,62,109,93,78],
         '102': [59,47,36,29,66,50,40,29,91,72,59,46,92,78,64,114,97,82], '102+': [60,49,38,30,68,52,41,30,95,75,61,48,95,80,66,119,101,85]}
    iko_tables(D, 'DHS', 10, OPEN10, 'Open')

iko()
for t in T:
    for row in t['v']:
        if len(row) != len(t['ranks']): raise SystemExit(f"bad row {t['fed']} {t['lift']} {t['dur']} {row}")
json.dump({'version': 1, 'tables': T}, open(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(SRC), 'data', 'ranks.json'), 'w'), separators=(',', ':'))
print(len(T), 'tables', dict(Counter(t['fed'] for t in T)))
for n in NOTES: print('NOTE', n)

# ---------------------------------------------------------------- performance factors (calibrated, not opinion)
# A factor is the exchange rate between lifts: how much one rep is worth so that equally elite performances score the
# same. It comes from the federations' top ranks (MSIC / MSEC / MSWC), which were set from the best performances in
# each lift. Density = reps x IKMF coefficient (one bell) / minutes of lifting / bodyweight. Factors are relative to a
# 10-minute snatch with one hand change (= 1), separately for 10-12 minute sets and for 30-60 minute sets.
import math
IKC = {4: .5, 6: .75, 8: 1.0, 10: 1.3, 12: 1.63, 14: 1.98, 16: 2.37, 18: 2.77, 20: 3.22, 22: 3.69, 24: 4.2, 26: 4.74,
       28: 5.32, 30: 5.95, 32: 6.62, 34: 7.33, 36: 8.1, 38: 8.91, 40: 9.78}
STD_KB = {('M', 30): 32, ('M', 60): 24, ('F', 30): 20, ('F', 60): 16, ('M', 12): 24, ('F', 12): 16}
def _bw(c): return c['hi'] if c['hi'] else c['lo'] * 1.1
def _gm(a): return math.exp(sum(math.log(x) for x in a) / len(a))
def elite_density():
    D = {}
    for t in T:
        if t['age'] != 'Open' or t['unit'] == 'pen' or t['dur'] == 5: continue
        i = [j for j, r in enumerate(t['ranks']) if r in ('MSIC', 'MSWC')]
        if not i: continue
        kb = t.get('kb') or STD_KB.get((t['g'], t['dur']))
        wm = 20 if t['lift'] == 'BI' else t['dur']
        sw = 'free' if t['sw'] == 'multi' else 'one'
        for c, v in zip(t['classes'], t['v']):
            reps = v[i[0]] / IKC[kb] if t['unit'] == 'ikmf' else v[i[0]]
            D.setdefault((t['lift'], sw, t['dur'], t['g']), []).append(reps * IKC[kb] / wm / _bw(c))
    return {k: sorted(v)[len(v) // 2] for k, v in D.items()}
def calibrate():
    E = elite_density()
    # free hand switching vs one hand change: 12-minute free-switch snatch against 10-minute one-switch snatch
    SW = _gm([E[('SN', 'free', 12, g)] / E[('SN', 'one', 10, g)] for g in 'MF'])
    F = {'short': {}, 'long': {}}, 
    F = F[0]
    # 10-12 minute sets: relative to the 10-minute one-switch snatch, same gender
    for (l, sw, d, g), x in E.items():
        if d in (10, 12):
            ref = E[('SN', 'one', 10, g)]
            F['short'].setdefault(l + '|' + sw, []).append(ref / x)
        elif d in (30, 60):
            ref = E.get(('SN', 'free', d, g))
            if ref: F['long'].setdefault(l + '|' + sw, []).append(ref / x / SW)   # a free-switch snatch rep = 1 / SW
    out = {grp: {k: round(_gm(v), 3) for k, v in d.items()} for grp, d in F.items()}
    s, l = out['short'], out['long']
    # The only 10-minute free-switch single-bell tables are IKMF Games tables, set by hand: use the marathon ratios
    # (worked out statistically from international results) for those lifts, and the switch rule for one-switch versions.
    for k in ('OAJ', 'OALC', 'OAHS'):
        s[k + '|free'] = l[k + '|free']
        s.setdefault(k + '|one', round(l[k + '|free'] * SW, 3))
    s['SN|free'] = round(1 / SW, 3)
    return out, round(SW, 3), {f'{k[0]}|{k[1]}|{k[2]}|{k[3]}': round(v, 4) for k, v in E.items()}
FACTORS, SWITCH, ELITE = calibrate()
TECH = {'OAJ': 1, 'OALC': 2, 'OAHS': 2, 'SN': 3, 'J': 4, 'DSPP': 4, 'BI': 4, 'LC': 5, 'LCPP': 5, 'DHS': 6}
json.dump({'version': 2, 'tables': T, 'factors': FACTORS, 'switch': SWITCH, 'elite': ELITE, 'tech': TECH},
          open(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(SRC), 'data', 'ranks.json'), 'w'), separators=(',', ':'))
print('switch', SWITCH); print(json.dumps(FACTORS, indent=1))
