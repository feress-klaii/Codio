"""Only run inside the ephemeral Linux image. Expected answers stay outside."""
import ast
import json
import os
import resource
import subprocess
import sys
import time

os.chdir('/tmp')
resource.setrlimit(resource.RLIMIT_FSIZE, (65536,65536))
job=json.load(sys.stdin)
py=job['language']=='python'
code=job['code']

def analyze():
    if not py:
        return json.loads(subprocess.check_output(['node','/opt/analyze.cjs'],input=code.encode(),timeout=2))
    try:
        tree=ast.parse(code)
        compile(tree,'submission.py','exec')
    except SyntaxError as exc:
        return dict(error=exc.msg,line=exc.lineno)
    nodes=list(ast.walk(tree))
    return dict(loops=any(isinstance(n,(ast.For,ast.While,ast.comprehension)) for n in nodes),
                conditions=any(isinstance(n,(ast.If,ast.IfExp,ast.Compare,ast.BoolOp)) for n in nodes),
                functions=any(isinstance(n,(ast.Return,ast.Lambda)) for n in nodes),
                recursion=any(isinstance(c,ast.Call) and getattr(c.func,'id',None)==f.name
                              for f in nodes if isinstance(f,ast.FunctionDef) for c in ast.walk(f)))

def run():
    features=analyze()
    if 'error' in features:
        return dict(features=features,results=[])
    deadline=time.monotonic()+5
    results=[]
    entry=job['entry']
    for index,args in enumerate(job['inputs']):
        remaining=deadline-time.monotonic()
        if remaining<=0:
            return dict(error='Time limit exceeded')
        body=code+'\n'
        if entry:
            if py:
                body+=f'import json as _codio_json\nprint(_codio_json.dumps({entry}(*{args!r}),allow_nan=False))'
            else:
                body+=f';console.log(JSON.stringify({entry}(...{json.dumps(args)})));'
        cmd=['python','-I','-B','-'] if py else ['node','--max-old-space-size=96','-']
        with open('out','w+b') as out, open('err','w+b') as err:
            try:
                p=subprocess.run(cmd,input=body.encode(),stdout=out,stderr=err,timeout=remaining)
            except subprocess.TimeoutExpired:
                return dict(error='Time limit exceeded')
            out.seek(0)
            data=out.read(65536)
            err.seek(0)
            diagnostic=err.read(65536)
        if max(len(data),len(diagnostic))>=65536:
            return dict(error='Output limit exceeded')
        text=data.decode(errors='replace').rstrip('\r\n')
        try:
            if p.returncode:
                raise ValueError()
            value=json.loads(text.split('\n')[-1]) if entry else text
            results.append(dict(value=value))
        except (ValueError, RecursionError):
            detail=diagnostic.decode(errors='replace')[-600:] if index<job['public'] else ''
            results.append(dict(error=detail or 'No valid result'))
    return dict(features=features,results=results)

try:
    answer=json.dumps(run(),allow_nan=False)
    print(answer if len(answer)<65536 else '{"error":"Output limit exceeded"}')
except Exception:
    print('{"error":"Runner could not process this submission"}')
