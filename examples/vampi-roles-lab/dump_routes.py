"""Print the lab's Flask route table in `flask routes` format (VAmPI's import layout stops `flask routes` itself from loading).
Run from the lab directory:  python dump_routes.py > routes.txt"""
import os, runpy, sys, flask
HERE = os.path.dirname(os.path.abspath(__file__))
def run(self, *a, **k):
    rows = []
    for r in self.url_map.iter_rules():
        rows.append((r.endpoint, ', '.join(sorted(x for x in r.methods if x not in ('HEAD', 'OPTIONS'))), r.rule))
    rows.sort(key=lambda x: x[2])
    w = [max(len(x[i]) for x in rows + [('Endpoint', 'Methods', 'Rule')]) for i in range(3)]
    print('Endpoint'.ljust(w[0]), 'Methods'.ljust(w[1]), 'Rule')
    print('-' * w[0], '-' * w[1], '-' * w[2])
    for e, m, r in rows: print(e.ljust(w[0]), m.ljust(w[1]), r)
    sys.exit(0)
flask.Flask.run = run
os.chdir(HERE); sys.path.insert(0, HERE)
runpy.run_path(os.path.join(HERE, 'app.py'), run_name='__main__')
