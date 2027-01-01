from typing import Literal
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field, field_validator
from catalog import LEVELS, public
from grader import grade

app=FastAPI(title='Codio P0')
app.add_middleware(CORSMiddleware,allow_origins=['http://localhost:5173','http://127.0.0.1:5173'],
                   allow_methods=['GET','POST'],allow_headers=['Content-Type'])

class Request(BaseModel):
    model_config=ConfigDict(extra='forbid',strict=True)

class Submission(Request):
    code:str
    level_id:int
    language:Literal['python','javascript']

    @field_validator('code')
    @classmethod
    def size(cls,value):
        if len(value.encode())>32768:
            raise ValueError('Maximum code size is 32 KiB.')
        return value

class Password(Request):
    password:str=Field(max_length=200)

def lookup(level_id):
    if level_id not in LEVELS:
        raise HTTPException(404,'Unknown mission.')
    return LEVELS[level_id]

@app.get('/levels')
def levels():
    return [public(level) for level in LEVELS.values()]

@app.get('/levels/{level_id}')
def level(level_id:int):
    return public(lookup(level_id))

@app.post('/levels/{level_id}/unlock')
def unlock(level_id:int,body:Password):
    lookup(level_id)
    ids=list(LEVELS)
    index=ids.index(level_id)
    return {'unlocked':index==0 or body.password.strip().casefold()==LEVELS[ids[index-1]]['songName'].strip().casefold()}

@app.post('/analyze-code')
def analyze(body:Submission):
    return grade(lookup(body.level_id),body.language,body.code)
