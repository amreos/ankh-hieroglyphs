from playwright.sync_api import sync_playwright
from pathlib import Path
from zipfile import ZipFile
from urllib.parse import urlparse
import json, sys, mimetypes, re, os
from collections import Counter
p=sync_playwright().start()
b=p.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--disable-gpu','--autoplay-policy=no-user-gesture-required'])
page=b.new_page(viewport={'width':390,'height':848},locale='ar-EG')
page.set_default_timeout(4000)
issues=[]
page.on('pageerror',lambda e: (issues.append(str(e)),print('ERROR',e)))
page.on('console',lambda msg: print(msg.type, msg.text[:220]) if msg.type=='error' else None)
archive=ZipFile(sys.argv[1] if len(sys.argv)>1 else 'prebuilt/base.aab')
prefix=('base/' if 'base/assets/index.html' in archive.namelist() else '')+'assets'
for f in Path('assets').rglob('*'):
 if f.is_file():
  assert f.read_bytes()==archive.read(prefix+'/'+str(f.relative_to('assets'))), f
seen=Counter()
online_mode='current'
online_hits=0

def web(r):
 global online_hits
 url=urlparse(r.request.url)
 path=url.path
 if url.netloc=='appassets.androidplatform.net' and path=='/check-updates':
  online_hits+=1
  assert not url.query and r.request.method=='GET' and 'cookie' not in r.request.headers
  if online_mode=='error':
   r.fulfill(status=404,body='');return
  r.fulfill(content_type='application/json',body=(Path('updates/arabic.json').read_text() if online_mode=='current' else json.dumps(update)))
  return
 if url.netloc!='appassets.androidplatform.net' or not re.fullmatch(r'/([a-zA-Z0-9_-]+\.(css|html|js|ttf|png)|clips/[0-9]+\.mp3)',path):
  issues.append(path);r.abort();return
 seen[path]+=1
 d=archive.read(prefix+path)
 hdr={'cache-control':'no-store','X-Content-Type-Options':'nosniff'}
 status=200
 if path.endswith('.mp3'):
  hdr['accept-ranges']='bytes'
  if 'range' in r.request.headers:
   x,y=r.request.headers['range'].split('=')[1].split('-')
   i,j=int(x),int(y) if y else len(d)-1
   hdr['content-range']=f'bytes {i}-{j}/{len(d)}'
   status=206
   d=d[i:j+1]
 hdr['content-length']=str(len(d))
 r.fulfill(status=status,body=d,headers=hdr,content_type=mimetypes.guess_type(path)[0])
page.route('**/*',web)
page.goto('https://appassets.androidplatform.net/index.html')
ev=page.evaluate
ev('document.fonts.ready')
def wait_play():
 for _ in range(40):
  if ev('player.currentTime>0.05'):return
  page.wait_for_timeout(100)
 raise Exception(ev('[player.error?.message,player.paused,player.currentSrc.slice(0,80),player.networkState,player.readyState]'))
def click(a):ev("(x)=>document.querySelector('[data-do=\"'+x+'\"]').click()",a)
def shot(name):
 page.wait_for_timeout(150);page.screenshot(path='out/'+name+'.png')
Path('out').mkdir(exist_ok=True)
shot('home')
print('Loaded',ev('[lex.length,atlas.length,corpus.length,lessons.length,lessons.reduce((a,x)=>a+x[3].length,0)]'))
print('fonts',ev('[...document.fonts].map(f=>f.family+" "+f.status)'))
assert ev('lessons.every(x=>x[3].every(y=>y[4].length===3 && new Set(y[4]).size===3))')
click('lesson:0')
wait_play()
click('toggle')
assert ev('player.paused && !p.audio')
click('answer:2');click('next')
for n in range(8):
 if n:click('lesson:'+str(n))
 while ev('active==="lesson"'):
  click('answer:0');click('next')
assert ev("p.done.length===8 && p.mistakes.length===1")
click('game:review');click('answer:0');click('next')
assert ev("p.stars===18 && p.mistakes.length===0")
for game in ('quiz','number','sentence'):
 click('nav:3');click('game:'+game)
 for i in range(5):
  click('answer:0')
  if game=='sentence':
   page.locator('#feedback [data-do^="open:s"]').click()
   assert ev("!overlay.hidden")
   click('close')
  click('next')
 assert ev("round.score===5 && active==='result'")
click('nav:3');click('game:match')
for i in range(4):click('pair:0:'+str(i));click('pair:1:'+str(i))
click('matchend')
assert ev("round.score===4 && active==='result'")
click('nav:3');click('game:draw')
box=page.locator('#canvas').bounding_box()
page.mouse.move(box['x']+25,box['y']+25);page.mouse.down()
page.mouse.move(box['x']+185,box['y']+60,steps=6);page.mouse.up()
assert ev('strokes.length===1')
click('undo');assert ev('strokes.length===0')
click('guide');assert ev("document.querySelector('.pad .h').hidden")
click('close');click('nav:1')
click('only');assert ev('matchList.length===1189');click('only')
click('pics');assert ev('matchList.length===12450');click('pics')
def query(s):
 page.locator('#q').fill(s)
 page.wait_for_timeout(400)
 return ev('matchList.length')
for word in ['بيت','البيت','𓉐','water','ankh','nfr','ꜥnḫ','Haus']:
 hits=query(word);print(word,hits,ev('matchList[0]?.[1]'));assert hits
click('clear');click('keys');click('insert:𓉐');click('open:w60220')
click('save:w60220');click('open:g𓉐');click('up');click('close')
click('reset');click('more');assert ev("$('results').children.length===72")
click('tab:g');assert query('G017') and ev('matchList[0][0]==="𓅓"')
click('clear');click('tab:s');click('only');assert ev('matchList.length===50')
assert query('بيتي جميل')>0;click('open:s8090');click('open:w60220')
assert ev('window.ankhBack() && historyStack.length===1')
click('close');click('nav:2')
for i in range(10):
 assert ev('p.phrase')==i
 click('audio:'+str(i+10));wait_play();click('phrase:1')
print('Checking all audio')
ev("""async()=>{for(let id of [...Array(8).keys(),...Array.from({length:13},(_,i)=>i+10)]){
 const a=new Audio('clips/'+id+'.mp3');await a.play();a.pause();if(!a.duration)throw Error('no duration '+id)}}""")
page.reload()
assert ev("p.saved.includes('w60220') && p.stars===37 && p.done.length===8 && !p.audio")
click('saved');assert ev('matchList.length===1')
click('nav:3');click('game:savedquiz');assert ev("round.qs.length===1 && round.qs[0][6]==='w60220'")
click('answer:0');click('open:w60220');click('close');click('next')
assert ev("round.score===1 && active==='result'")
click('nav:3');click('game:words')
for i in range(5):
 assert ev('new Set(round.qs[round.pos][4]).size===3')
 click('answer:0');click('next')
assert ev("round.score===5 && active==='result'")
click('nav:0')
page.locator('[data-do^="today:"]').click()
assert ev('p.phrase===Math.floor(Date.now()/86400000)%10')
click('nav:0')
click('about');assert 'TLA' in page.locator('#sheet').text_content();click('close')
for w in [320,360,412,800,1280]:
 page.set_viewport_size({'width':w,'height':720})
 for i in range(4):
  click('nav:'+str(i))
  assert ev('document.documentElement.scrollWidth<=innerWidth'),(i,w)
click('nav:1')
click('updates')
update={'format':'ankh-ar-1','base':'tla-2024-2018-v18-u17','version':9999,'changes':[['words','60220','معنى تجريبي']]}
assert online_hits==0
if ev("!!BUILT_IN.repo"):
 page.click('#checkOnline')
 page.wait_for_selector('#updateNotice:has-text("مساوية")')
 online_mode='error'
 page.click('#checkOnline')
 page.wait_for_selector('#updateNotice:has-text("تعذّر")')
 online_mode='test'
 page.click('#checkOnline')
 page.wait_for_selector('#updateNotice button')
 assert online_hits==3 and ev("lexMap.get('60220')[6]==='بيت أو معبد'")
 with page.expect_navigation():page.locator('#updateNotice button').click()
 assert ev("lexMap.get('60220')[6]==='معنى تجريبي' && p.saved.includes('w60220')")
 click('about');click('updates')
 page.click('#undoUpdate')
 with page.expect_navigation():page.locator('#updateNotice button').click()
 click('nav:1');click('updates')
 print('On-demand updates, offline fallback and action confirmation passed')
def upload(data):
 page.locator('#updatePicker').set_input_files({'name':'arabic.json','mimeType':'application/json','buffer':json.dumps(data).encode()})
 page.wait_for_timeout(130)
upload(dict(update,changes=[['words','60220','<b>اختبار</b>']]))
assert 'غير متوافق' in page.locator('#updateNotice').text_content()
upload(update)
with page.expect_navigation():page.locator('#updateNotice button').click()
assert ev("lexMap.get('60220')[6]==='معنى تجريبي' && p.saved.includes('w60220')")
click('about');click('updates')
page.click('#undoUpdate')
with page.expect_navigation():page.locator('#updateNotice button').click()
assert ev("lexMap.get('60220')[6]==='بيت أو معبد' && p.saved.includes('w60220')")
print('Catalog import and reset passed')
print('Audio requested' ,len([x for x in seen if 'mp3' in x]))
assert not issues,issues
print('All tests passed')
b.close()
p.stop()
