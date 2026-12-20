from pathlib import Path
import re
root=Path(__file__).resolve().parents[1]
css=(root/'css/main.css').read_text()
app=(root/'js/app.js').read_text()
assert 'math-sheet-box ve-study-block ve-study-copy' in app
assert re.search(r'\.math-sheet-box\.ve-study-copy,\s*#tab-vault #worked-solutions-list \.math-sheet-box\.ve-study-copy\s*\{\s*color:#121d32;',css)
assert css.rfind('.math-sheet-box.ve-study-copy,') > css.index('.ve-study-copy {min-width')
assert 'main.css?v=study-contrast-1' in (root/'index.html').read_text()
def lum(h):
 c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
 c=[x/12.92 if x<=0.04045 else ((x+0.055)/1.055)**2.4 for x in c]
 return sum(x*y for x,y in zip(c,(.2126,.7152,.0722)))
ratio=(lum('F8FAFC')+.05)/(lum('121d32')+.05)
assert ratio>=7
print(f'PASS: white-sheet dark ink {ratio:.2f}:1; scoped override after dark-card styles; cache version updated. CSS/static contrast check.')
