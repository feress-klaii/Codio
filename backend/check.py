"""Offline catalog/API checks. Optional --docker runs the solution matrix."""
import sys

from fastapi.testclient import TestClient
from main import app,LEVELS
from grader import equal

client=TestClient(app)
levels=client.get('/levels').json()
assert len(levels)==len(LEVELS)
assert not equal(True,1) and not equal([True],[1])
for i,l in enumerate(levels):
    assert not set(l).intersection({'hiddenTests','password','songName','criteria','entry','publicTests'})
    if i:
        route=f"/levels/{l['id']}/unlock"
        assert client.post(route,json={'password':LEVELS[levels[i-1]['id']]['songName']}).json()['unlocked']
        assert not client.post(route,json={'password':''}).json()['unlocked']
    for lang,key in [('python','starterCode'),('javascript','starterCodeJS')]:
        body=dict(level_id=l['id'],language=lang,code=l[key])
        r=client.post('/analyze-code',json=body).json()
        assert r['harmony_score']==0 and not r['completed']
for field in ['expected_output','test_runner','criteria','loops_required']:
    assert client.post('/analyze-code',json={**body,field:''}).status_code==422
assert client.post('/analyze-code',json={**body,'language':'other'}).status_code==422
assert client.post('/analyze-code',json={**body,'level_id':-100}).status_code==404
assert client.post('/analyze-code',json={**body,'code':'x'*32769}).status_code==422
print('Catalog, unlocks, starter scores and API validation passed.',flush=True)
if '--docker' in sys.argv:
    from references import solutions
    from concurrent.futures import ThreadPoolExecutor
    def submit(i,lang,code):
        response=client.post('/analyze-code',json=dict(level_id=i,language=lang,code=code))
        assert response.status_code==200,response.text
        return response.json()
    def check(pair):
        i,j=pair
        lang=['python','javascript'][j]
        r=submit(i,lang,solutions[i][j])
        ok=r['completed'] and r['harmony_score']==100 and all(v['synced'] and v['progress']==1 for v in r['layers'].values())
        print(i,lang,'PASS' if ok else r,flush=True)
        return ok
    with ThreadPoolExecutor(max_workers=2) as pool:
        passed=list(pool.map(check,[(i,j) for i in solutions for j in range(2)]))
    assert all(passed)
    r=submit(9,'python','def fib(n): return n')
    assert not r['completed'] and 0<r['harmony_score']<100 and any(0<s['progress']<1 for s in r['layers'].values())
    for lang,code in [('python','def fib(n): return [0,1,1,2,3,5,8,13,21,34,55][n]'),
                      ('javascript','const fib=n=>[0,1,1,2,3,5,8,13,21,34,55][n]')]:
        blocked=submit(9,lang,code)
        assert not blocked['completed'] and 'recursion' in blocked['feedback']
    assert submit(1,'javascript' ,'function broken( {')['error_line']==1
    assert submit(0,'python','print("x"*70000)')['output']=='Output limit exceeded'
    assert submit(0,'python','while True: pass')['output']=='Time limit exceeded'
    print('All reference runs, partial, syntax, timeout and output tests passed.')
