"""Compare typed return values outside the runner. Audio and points are independent."""
from executor import execute

def equal(a,b):
    if type(a) in (int,float) and type(b) in (int,float):
        return a==b
    if type(a)!=type(b):
        return False
    if isinstance(a,list):
        return len(a)==len(b) and all(equal(x,y) for x,y in zip(a,b))
    if isinstance(a,dict):
        return a.keys()==b.keys() and all(equal(a[k],b[k]) for k in a)
    return a==b

def display(value,level,lang):
    if isinstance(value,list) and 'join' in level:
        return level['join'].join(map(str,value))
    if isinstance(value,bool) and lang=='javascript':
        return str(value).lower()
    return str(value)

def grade(level,lang,code):
    stdout=level['mode']=='stdout'
    public=level['publicTests']
    private=level['hiddenTests']
    if stdout:
        public=[dict(args=[],expected=level.get('expectedOutputJS' if lang=='javascript' else 'expectedOutput',level['expectedOutput']).strip())]
    cases=public+private
    n=len(public)
    starter=level['starterCode' if lang=='python' else 'starterCodeJS']
    def fail(message,line=None):
        return dict(output=message,error_line=line,completed=False,harmony_score=0,layers={},feedback=message,songName=None)
    if not code.strip() or code.strip()==starter.strip():
        return fail('Start by editing the starter code.')
    response=execute(dict(code=code,language=lang,entry=level['entry'].get(lang),inputs=[t['args'] for t in cases],public=n))
    if response.get('error'):
        return fail(response['error'])
    features=response['features']
    if features.get('error'):
        return fail(features['error'],features.get('line'))
    results=response['results']
    if len(results)!=len(cases):
        return fail('Incomplete runner response.')
    if stdout and 'value' in results[0]:
        results[0]['value']=results[0]['value'].strip()
    flags=['value' in r and equal(r['value'],t['expected']) for r,t in zip(results,cases)]
    passed=sum(flags[:n])
    hidden=sum(flags[n:])
    a=passed/n
    b=hidden/len(private) if private else a
    concept=level['concept']
    met=not concept or features.get(concept,False)
    completed=all(flags) and met
    # Structural tags are advisory unless explicitly required. Never block an
    # equivalent correct implementation solely for choosing another idiom.
    evidence=any(flags) or (stdout and features.get('loops') and 'value' in results[0])
    # Preserve the original per-level point allocations. Structural credit
    # needs behavioral evidence. Alternative idioms earn credit via tests.
    def structure(key):
        if not evidence:
            return 0
        if key==concept:
            return float(bool(features.get(key)))
        return max((a+b)/2,0.5 if features.get(key) else 0)
    progress={'correct_output':a,'all_hidden_passed':b,'no_syntax_error':a,
              'functions':structure('functions'),'conditions':structure('conditions'),
              'loops':structure('loops')}
    layers={}
    points=0
    for c in level['criteria']:
        fraction=progress[c['key']]
        if not met and concept=='recursion' and c['key']=='functions':
            fraction=0
        points+=fraction*c['weight']
        synced=fraction==1 and passed==n and met
        sound=1 if synced else round(fraction*.85,4)
        layers[c['layer']]=dict(progress=sound,synced=synced)
    output='\n'.join(r['error'] if 'error' in r else display(r['value'],level,lang) for r in results[:n])
    feedback=[f'Examples {passed}/{n}']
    if private:
        feedback.append(f'Additional tests {hidden}/{len(private)}')
    if not met:
        feedback.append('Required: '+concept)
    if passed<n:
        first=flags[:n].index(False)
        feedback.append(f'Example {first+1} expected '+display(public[first]['expected'],level,lang))
    elif hidden<len(private):
        feedback.append('Check edge cases and return types.')
    return dict(output=output,feedback=' | '.join(feedback),layers=layers,
                harmony_score=100 if completed else min(99,round(points)),
                completed=completed,songName=level['songName'] if completed else None,
                tests=dict(public=[passed,n],hidden=[hidden,len(private)]))
