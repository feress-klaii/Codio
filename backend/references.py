"""Local regression fixtures only. Keep these out of the browser bundle."""
solutions={
0:('for i in range(5): print(i)','for(let i=0;i<5;i++) console.log(i)'),
1:('def formatReport(n,a,s): return f"Name: {n}, Age: {a}, Score: {s:.2f}"','function formatReport(n,a,s){return "Name: "+n+", Age: "+a+", Score: "+s.toFixed(2)}'),
2:('def sumEven(a): return sum(x for x in a if x%2==0)','const sumEven=a=>a.filter(x=>x%2===0).reduce((x,y)=>x+y,0)'),
3:('class Solution:\n def isPalindrome(self,x):return str(x)==str(x)[::-1]','const isPalindrome=x=>String(x)===String(x).split("").reverse().join("")'),
4:('def filterSquares(a):return [x*x for x in a if x>0]','const filterSquares=a=>a.filter(x=>x>0).map(x=>x*x)'),
5:('def uniqueValues(a):return list(dict.fromkeys(a))','const uniqueValues=a=>[...new Set(a)]'),
6:('def mostFrequent(a):return min(a,key=lambda x:(-a.count(x),x))','function mostFrequent(a){const count=x=>a.filter(y=>y===x).length;return [...a].sort((x,y)=>count(y)-count(x)||x-y)[0]}'),
7:('def topScorer(a):return max(a,key=lambda s:s["score"])["name"]','const topScorer=a=>a.sort((x,y)=>y.score-x.score)[0].name'),
8:("""def filterValid(a):return [x for x in a if x['value']>0]
def groupByType(a):
 d={}
 for x in a:d.setdefault(x['type'],[]).append(x['value'])
 return d
def processSignals(a):
 return ', '.join(f'{k}: {sum(v)/len(v):.2f}' for k,v in sorted(groupByType(filterValid(a)).items()))""",
"""const filterValid=a=>a.filter(x=>x.value>0);
function groupByType(a){let d={};for(let x of a)(d[x.type]??=[]).push(x.value);return d}
function processSignals(a){const d=groupByType(filterValid(a));return Object.keys(d).sort().map(k=>k+': '+(d[k].reduce((x,y)=>x+y)/d[k].length).toFixed(2)).join(', ')}"""),
9:('def fib(n):return n if n<2 else fib(n-1)+fib(n-2)','function fib(n){return n<2?n:fib(n-1)+fib(n-2)}'),
10:('from itertools import groupby\ndef compress(s):return "".join(k+str(len(list(v))) for k,v in groupby(s))',r'function compress(s){return (s.match(/(.)\1*/g)||[]).map(x=>x[0]+x.length).join("")}'),
11:("""def binarySearch(a,x):
 lo,hi=0,len(a)-1
 while lo<=hi:
  m=(lo+hi)//2
  if a[m]==x:return m
  if a[m]<x:lo=m+1
  else:hi=m-1
 return -1""","function binarySearch(a,x){let l=0,r=a.length-1;while(l<=r){let m=(l+r)>>1;if(a[m]===x)return m;if(a[m]<x)l=m+1;else r=m-1}return -1}"),
12:('def sortByDistance(a,t):return sorted(a,key=lambda x:(abs(x-t),x))','const sortByDistance=(a,t)=>a.sort((x,y)=>Math.abs(x-t)-Math.abs(y-t)||x-y)'),
13:("""def isBalanced(s):
 a=[]
 for x in s:
  if x in '([{':a.append(x)
  elif not a or a.pop()!='([{'[')]}'.index(x)]:return False
 return not a""","function isBalanced(s){let a=[];for(let x of s)if('([{'.includes(x))a.push(x);else if(a.pop()!=='([{'[')]}'.indexOf(x)])return false;return !a.length}"),
14:("""def maxDepth(s,d=0):
 if d<0:return -1
 if not s:return d if d==0 else -1
 n=maxDepth(s[1:],d+(1 if s[0]=='(' else -1))
 return max(n,d) if n>=0 else -1
def isBalanced(s):return maxDepth(s)>=0
def rankSignals(a):return ', '.join(sorted(filter(isBalanced,a),key=lambda s:(-maxDepth(s),s)))""",
"""function maxDepth(s,d=0){if(d<0)return -1;if(!s)return d?-1:0;let n=maxDepth(s.slice(1),d+(s[0]==='('?1:-1));return n<0?-1:Math.max(n,d)}
const isBalanced=s=>maxDepth(s)>=0;
function rankSignals(a){return a.filter(isBalanced).sort().sort((x,y)=>maxDepth(y)-maxDepth(x)).join(', ')}"""),
15:('def inorder(t):return inorder(t.get("left"))+[t["val"]]+inorder(t.get("right")) if t else []','function inorder(t){return t?[...inorder(t.left),t.val,...inorder(t.right)]:[]}'),
16:('def bfs(g,s):\n q=[s]\n for x in q:\n  for y in g[x]:\n   if y not in q:q.append(y)\n return q','function bfs(g,s){let q=[s];for(let x of q)for(let y of g[x])if(!q.includes(y))q.push(y);return q}'),
17:('def dfs(g,s,q=None):\n if q is None:q=[]\n q.append(s)\n for y in g[s]:\n  if y not in q:dfs(g,y,q)\n return q','function dfs(g,s,q=[]){q.push(s);for(let y of g[s])if(!q.includes(y))dfs(g,y,q);return q}'),
18:('def twoSum(a,t):\n d={}\n for i,x in enumerate(a):\n  if t-x in d:return [d[t-x],i]\n  d[x]=i\n return []','function twoSum(a,t){let d=new Map();for(let [i,x] of a.entries()){if(d.has(t-x))return [d.get(t-x),i];d.set(x,i)}return []}'),
19:('from functools import cache\n@cache\ndef climb(n):return n if n<3 else climb(n-1)+climb(n-2)','function climb(n,m={}){return n<3?n:(m[n]??=climb(n-1,m)+climb(n-2,m))}'),
20:("""def buildDistances(g,s):
 d,q={s:0},[s]
 for x in q:
  for y in g[x]:
   if y not in d:d[y]=d[x]+1;q.append(y)
 return d
def findFarthest(d):return min(d,key=lambda x:(-d[x],x))
def networkSummary(g,s):
 d=buildDistances(g,s)
 k=findFarthest(d)
 return f'farthest: {k}, hops: {d[k]}'""",
"""function buildDistances(g,s){let d={[s]:0},q=[s];for(let x of q)for(let y of g[x])if(!(y in d)){q.push(y);d[y]=d[x]+1}return d}
function findFarthest(d){return Object.keys(d).sort().sort((a,b)=>d[b]-d[a])[0]}
function networkSummary(g,s){let d=buildDistances(g,s),k=findFarthest(d);return 'farthest: '+k+', hops: '+d[k]}""")
}
