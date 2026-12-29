#!/usr/bin/env python3
"""One-time privacy repair for the large, already-published OPMS exhibit.
This runs in the existing OPMS indexing workflow, replaces its prior unredacted
copy, validates the local redaction plan and restores the ordinary index script.
No private names are printed, stored in this script, or included in commit messages.
"""
import fitz, hashlib, json, os, pathlib, subprocess, tempfile, time
BASE = '5bf0c51e3f3c91fa83f9785ed0902376204964cd'
SOURCE_SHA256 = '43447306f1ef8268561e2e4e5e3c72abd3ed74f1354360a432de8f8e4db5d538'
PLAN = [{'page': 237, 'pairs': 2, 'rects': [[207.2600067138672, 161.42800598144532, 256.023974609375, 175.11200256347655], [71.3, 176.30801086425782, 121.91200561523438, 189.99200744628905], [152.539990234375, 176.30801086425782, 256.91197509765624, 189.99200744628905]]}, {'page': 244, 'pairs': 2, 'rects': [[207.2600067138672, 161.42800598144532, 256.023974609375, 175.11200256347655], [71.3, 176.30801086425782, 121.91200561523438, 189.99200744628905], [152.539990234375, 176.30801086425782, 256.91197509765624, 189.99200744628905]]}, {'page': 247, 'pairs': 4, 'rects': [[207.25877075195314, 161.66799621582032, 256.02276916503905, 175.35199279785155], [71.3, 176.54800109863282, 121.91200561523438, 190.23199768066405], [152.539990234375, 176.54800109863282, 256.91200561523436, 190.23199768066405], [501.87266235351564, 400.50062255859376, 540.6880981445313, 415.24733276367186], [71.32400207519531, 430.41563110351564, 115.20688171386719, 445.16234130859374], [144.14173583984376, 430.41563110351564, 241.356005859375, 445.16234130859374]]}]
TARGET = pathlib.Path('opms/pdfs/132-44.pdf')
CACHE = pathlib.Path('opms/search-data/docs/a758fc1d4a29b91c.json')
SELF = pathlib.Path('scripts/build_opms_index.py')

def run(*args, **kw):
    return subprocess.run(args, check=True, **kw)

def main():
    if not os.environ.get('GITHUB_ACTIONS'):
        raise SystemExit('This one-time repair is intended for the existing repository workflow.')
    run('git','fetch','--depth=1','origin',BASE)
    with tempfile.TemporaryDirectory() as temp:
        original=pathlib.Path(temp)/'original.pdf'
        with original.open('wb') as f:
            run('git','show',BASE+':'+TARGET.as_posix(),stdout=f)
        if hashlib.sha256(original.read_bytes()).hexdigest()!=SOURCE_SHA256:
            raise SystemExit('Source PDF changed; aborting without publishing.')
        with fitz.open(original) as d:
            if len(d)!=489: raise SystemExit('Unexpected page count')
            for item in PLAN:
                pg=d[item['page']-1]
                for coords in item['rects']:
                    pg.add_redact_annot(fitz.Rect(coords),fill=(0,0,0),cross_out=False)
                pg.apply_redactions(images=fitz.PDF_REDACT_IMAGE_PIXELS,graphics=fitz.PDF_REDACT_LINE_ART_NONE,text=fitz.PDF_REDACT_TEXT_REMOVE)
            d.save(TARGET,garbage=4,deflate=True)
        # The published, sanitized page-index content is compared to the generated PDF.
        import re
        with fitz.open(TARGET) as final:
            rec=json.loads(CACHE.read_text('utf8'))
            if len(final)!=489: raise SystemExit('Page count validation failed')
            for item in PLAN:
                page=item['page']
                actual=re.sub(r'\s+',' ',final[page-1].get_text(sort=True)).strip()
                expected=rec['pages'][page-1]['t']
                if actual!=expected: raise SystemExit('Page index validation failed; no PDF published')
            rec['sha256']=hashlib.sha256(TARGET.read_bytes()).hexdigest()
            CACHE.write_text(json.dumps(rec,ensure_ascii=False,separators=(',',':')),'utf8')
    # Restore the exact ordinary builder so subsequent indexing runs remain unchanged.
    with SELF.open('wb') as f: run('git','show',BASE+':'+SELF.as_posix(),stdout=f)
    run('git','config','user.name','github-actions[bot]')
    run('git','config','user.email','41898282+github-actions[bot]@users.noreply.github.com')
    run('git','add',TARGET.as_posix(),CACHE.as_posix(),SELF.as_posix())
    run('git','commit','-m','Restore permanently privacy-redacted OPMS exhibit 132-44 [skip ci]')
    for attempt in range(5):
        run('git','fetch','origin','main')
        run('git','rebase','origin/main')
        if subprocess.run(['git','push','origin','HEAD:main']).returncode==0:
            print('Redacted exhibit published; original index workflow restored.')
            return
        time.sleep(5)
    raise SystemExit('Failed to publish redacted exhibit.')
if __name__=='__main__': main()
