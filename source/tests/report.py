"""Sums up what the AI players found: python3 tests/report.py <logs...>"""
import json,sys,collections
c=collections.Counter(); ex={}; ends=collections.Counter(); why=collections.Counter(); n=T=0
for f in sys.argv[1:]:
    for l in open(f):
        try: r=json.loads(l)
        except Exception: print('RAW',l[:300]); continue
        if 'crash' in r: print('CRASH',r['seed'],r['crash'][:400]); continue
        n+=1; T+=r['t']; ends[r['end']]+=1
        if r['end']=='dead': why[' '.join(r['res'][1].split()[:5])]+=1
        if r.get('errors'): print('ERR',r['seed'],r['errors'])
        for q in r['log']: c[q['kind']]+=1; ex.setdefault(q['kind'],[]).append((r['seed'],r['job'],r['style'],q['t'],str(q['x'])[:1100]))
print(n,'sessions',T,'s',dict(ends),dict(why))
for k,m in c.most_common(): print('##',k,m); [print('  ',e) for e in ex[k][:4]]
