import json
import subprocess
import threading
import uuid
from fastapi import HTTPException

slots = threading.BoundedSemaphore(2)

def execute(job):
    if not slots.acquire(blocking=False):
        raise HTTPException(429,'Both runners are busy. Retry shortly.')
    name='codio-'+uuid.uuid4().hex
    command=['docker','run','--pull=never','--rm','--name',name,'-i',
             '--network=none','--read-only','--cap-drop=ALL',
             '--security-opt=no-new-privileges','--user=65534:65534',
             '--tmpfs=/tmp:rw,nosuid,nodev,noexec,size=16m,mode=1777',
             '--cpus=1','--memory=256m','--memory-swap=256m','--pids-limit=48',
             '--log-driver=none','codio-p0:local']
    try:
        result=subprocess.run(command,input=json.dumps(job).encode(),capture_output=True,timeout=15,check=True)
        response=json.loads(result.stdout)
        if not isinstance(response,dict):
            raise ValueError()
        return response
    except subprocess.TimeoutExpired:
        try:
            subprocess.run(['docker','rm','-f',name],capture_output=True,timeout=6)
        except (OSError,subprocess.TimeoutExpired):
            raise HTTPException(503,'Docker cleanup failed. Check running containers.')
        raise HTTPException(504,'Runner deadline exceeded.')
    except (OSError,subprocess.CalledProcessError,ValueError):
        raise HTTPException(503,'Runner unavailable. Check Docker Desktop and the codio-p0:local image.')
    finally:
        slots.release()
