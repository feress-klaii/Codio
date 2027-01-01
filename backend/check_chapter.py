"""Local chapter asset and scoring invariants. No playback or external services."""
from pathlib import Path
from catalog import LEVELS, public

assets = Path(__file__).resolve().parents[1] / 'frontend' / 'public'
chapter = list(LEVELS.values())[:9]
assert [l['id'] for l in chapter] == [0,1,3,2,4,5,6,7,8]
for level in chapter:
    visible = public(level)
    assert 'practiceHint' in visible and 'songName' not in visible
    audible = {k:s for k,s in level['layers'].items() if s and not s.get('visualOnly')}
    for key,stem in audible.items():
        path = assets / stem['src'].lstrip('/')
        assert path.is_file() and path.stat().st_size, (level['id'],key)
    if level['id']==7:
        assert set(audible)=={'drums','bass','melody'}
        assert level['layers']['chords']['visualOnly']
        assert len(level['criteria'])==4 and sum(c['weight'] for c in level['criteria'])==100
    if level['id']==8:
        assert len(audible)==5 and level['isBoss']
print('First chapter passed: 9 missions, 3 audio + 1 visual on Peak Signal, 5 boss stems.')
