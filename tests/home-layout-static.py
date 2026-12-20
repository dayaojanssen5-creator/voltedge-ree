from pathlib import Path
from html.parser import HTMLParser
import re
root=Path(__file__).resolve().parents[1]
html=(root/'index.html').read_text()
css=(root/'css/home.css').read_text()
class Home(HTMLParser):
 def __init__(self):
  super().__init__();self.in_home=False;self.depth=0;self.children=[];self.links=[];self.monitor=0
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if tag=='link':self.links.append(a.get('href',''))
  if a.get('id')=='tab-home':self.in_home=True;self.depth=0;return
  if not self.in_home:return
  if self.depth==0:self.children.append((tag,a))
  if 'data-ve-mock-monitor' in a:self.monitor+=1
  if tag not in ('area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr'):self.depth+=1
 def handle_endtag(self,tag):
  if not self.in_home:return
  if self.depth==0 and tag=='section':self.in_home=False;return
  self.depth-=1
p=Home();p.feed(html)
expected=['count','review','goal','recommended','ready','weekly','announcements']
mapping={'ve-review':'review','ve-countdown':'count','ve-goal':'goal','ve-recommended':'recommended','ve-ready':'ready','ve-weekly':'weekly','ve-announcements':'announcements'}
shown=[]
for tag,a in p.children:
 if 'hidden' in a:
  assert 'inert' in a
  continue
 matched=[area for cls,area in mapping.items() if cls in a.get('class','').split()]
 assert len(matched)==1,(tag,a)
 shown.extend(matched)
assert shown==expected,shown
assert p.monitor==0
assert html.count('data-ve-mock-monitor')==1
layouts=[x for x in re.findall(r'grid-template-areas:\s*((?:"[^"]+"\s*)+);',css) if 'announcements' in x]
assert len(layouts)==2
for idx,layout in enumerate(layouts):
 rows=re.findall(r'"([^"]+)"',layout)
 assert all(len(r.split())==(1 if idx==0 else 12) for r in rows)
 assert set(' '.join(rows).split())==set(expected)
 if idx==0: assert ' '.join(rows).split()==expected
 else: assert rows[0].split().count('count')==12 and rows[1].split().count('review')==7
for file in [*root.glob('css/*.css'),root/'index.html']:
 if file.name=='home.css':continue
 # The top-level Home grid is owned exclusively by home.css, including later-loaded stylesheets.
 assert not re.search(r'#tab-home(?:\s*:not\(\.hidden\))?\s*\{[^{}]*grid-template-areas\s*:',file.read_text()),file
assert len([a for a in p.links if '/css/home.css?' in a])==1
assert html.index('/css/student-workspace.css?')<html.index('/css/home.css?')<html.index('</head>')
assert not re.search(r'#tab-home:has\([^\n]*data-ve-mock-monitor',html+(root/'css/main.css').read_text()+css)
assert html.index('ve-home-card ve-countdown') < html.index('id="ve-home-streak-card"') < html.index('ve-home-card ve-review')
assert 'grid-template-columns:minmax(0,3fr) minmax(0,1fr)' in css
assert html.count('id="ve-home-streak"')==1
print('PASS: Home countdown and streak share the first card, seven visible cards in responsive order, existing IDs preserved.')
