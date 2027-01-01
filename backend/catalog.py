from pathlib import Path
import json
import re

VISIBLE='id order title description challenge examples type starterCode starterCodeJS hint editorHeight requiredFeatures layerDisplay layers startAt isBoss'.split()

def public(level):
    view={key:level[key] for key in VISIBLE if key in level}
    if 'practiceHint' in level:
        view['practiceHint']=level['practiceHint']
    return view

def load(root=Path(__file__).parent/'levels'):
    records=[]
    for path in root.glob('*.json'):
        level=json.loads(path.read_text(encoding='utf-8-sig'))
        if level['status']=='draft':
            continue
        def require(ok,message):
            if not ok:
                raise ValueError(f'{path.name}: {message}')
        require(level['status']=='published','invalid status')
        require(all(k in level for k in VISIBLE if k!='isBoss'),'missing display field')
        require(isinstance(level['id'],int) and isinstance(level['order'],int),'integer id/order required')
        require(level['mode'] in ('stdout','function'),'invalid mode')
        require(level['concept'] in ('','loops','recursion'),'unknown concept')
        require(level['songName'].strip() and level['startAt']>=0,'missing title or invalid cue')
        criteria=level['criteria']
        layers={k for k,v in level['layers'].items() if v}
        require(len(criteria)==len(layers) and {c['layer'] for c in criteria}==layers,'one criterion per stem')
        require(sum(c['weight'] for c in criteria)==100,'weights must total 100')
        for c in criteria:
            require(c['key'] in ('functions','conditions','loops','no_syntax_error','correct_output','all_hidden_passed') and c['weight']>0,'invalid criterion')
        for key in layers:
            stem=level['layers'][key]
            require(key in level['layerDisplay'] and (stem.get('visualOnly') is True or stem['src'].startswith('/audio/')) and stem.get('start',0)>=0,'invalid layer')
        if level['mode']=='function':
            for lang in ['python','javascript']:
                require(re.fullmatch(r'(?:Solution\(\)\.)?[A-Za-z_]\w*',level['entry'][lang]),'invalid entry')
            require(level['publicTests'] and level['hiddenTests'],'missing tests')
            for t in level['publicTests']+level['hiddenTests']:
                require(isinstance(t['args'],list) and 'expected' in t,'invalid case')
        else:
            require('expectedOutput' in level,'missing stdout target')
        records.append(level)
    for field in ['id','order']:
        if not records or len({r[field] for r in records})!=len(records):
            raise ValueError('Empty catalog or duplicate '+field)
    return {l['id']:l for l in sorted(records,key=lambda r:r['order'])}

LEVELS=load()
