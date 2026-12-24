from pathlib import Path
from collections import Counter
import re
from html.parser import HTMLParser
import subprocess
root=Path(__file__).resolve().parents[1]
class IDs(HTMLParser):
 def __init__(self): super().__init__();self.ids=[];self.scripts=[]
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if 'id' in a:self.ids.append(a['id'])
  if tag=='script' and 'src' in a:self.scripts.append(a['src'])
p=IDs();html=(root/'index.html').read_text();p.feed(html)
for key in ['ve-home-priorities','ve-vault-global-search','ve-vault-bookmarks','ve-vault-recents','ve-analytics-panel','home-exercise-progress','ve-home-goal-count','ve-home-ring-value','ve-review-subject','ve-home-review-bar','ve-vault-menu','ve-vault-back']:
 assert p.ids.count(key)==1,key
for script in ['app','portal-loader','analytics-vault','analytics-panel','study-dashboard','secure-quiz','scan-access']:
 subprocess.run(['node','--check',str(root/'js'/f'{script}.js')],check=True)
panel=(root/'js/analytics-panel.js').read_text()
review=panel[panel.index('async function openQuizReview'):panel.index('function normalized')]
assert "action:'page'" in review and "action:'answer'" not in review
assert 'deck.completed!==true' in review and 'deck.attempt!==item.id' in review
assert 'session.user.id!==identity' in review
assert "const count=number(r.wrong)" in panel and "count+' wrong ›'" in panel
assert 'lower.append(subjectCard(rows),chart(result))' in panel
assert "root.append(top,encouragement(result)" in panel
dashboard=(root/'js/study-dashboard.js').read_text()
assert 'veLabsFormulaItems.has(item)' in dashboard and 'storageKey(id)' in dashboard
assert "'/api/analytics?mode=quiz'" in dashboard
assert 'homeTicket++' in dashboard and 'homeRequest?.abort()' in dashboard
assert 'veDecorateStudyEntry?.(item,card,focus)' in (root/'js/app.js').read_text()
assert "switchTab(state.origin)" in (root/'js/analytics-vault.js').read_text()
assert 've-home-exam-topics' in html and 've-vault-exam-topics' in html
print('PASS: 12 unique required DOM IDs, 7 JS parsers, read-only guards, route and account-isolation structure. Static checks only.')
