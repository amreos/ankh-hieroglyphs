"""Smoke-test the packaged UI and device locale selection (requires Playwright)."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os, json
assets = Path(__file__).resolve().parents[1] / 'assets'
url = (assets/'index.html').as_uri()
issues = []
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--disable-gpu','--allow-file-access-from-files'])
    def test_page(tag):
        page=b.new_page(viewport={'width':360,'height':800},locale=tag)
        page.on('pageerror',lambda e:issues.append((tag,str(e))))
        page.on('request',lambda r:issues.append((tag,r.url)) if not r.url.startswith('file:') else None)
        page.goto(url)
        page.evaluate('document.fonts.ready')
        return page
    p=test_page('en-GB')
    codes=p.evaluate('Object.keys(LocaleUI.languages)')
    assert len(codes)==35 and len(set(codes))==35
    assert p.evaluate('Object.values(LANGUAGE_DATA).every(a=>a.length===LANGUAGE_DATA.ar.length && a.every(x=>x.trim()))')
    for tag,expected in [('zh-Hant-HK','zh-TW'),('zh-Hans-TW','zh-CN'),('zh-MO','zh-TW'),('nb-NO','no'),('iw-IL','he'),('in-ID','id'),('tl-PH','fil'),('zz-FL','en'),('pt-PT','pt'),('es-MX','es')]:
        assert p.evaluate('tag=>LocaleUI.resolve([tag])',tag)==expected
    assert p.evaluate("LocaleUI.resolve(['zz','de-CH','en'])")== 'de'
    p.close()
    for key in codes:
        tag={'ar':'ar-EG','en':'en-US','he':'he-IL','es':'es-MX','pt':'pt-BR','no':'nb-NO'}.get(key,key)
        p=test_page(tag)
        assert p.evaluate('LocaleUI.code')==key,(tag,p.evaluate('navigator.languages'))
        assert p.evaluate('document.documentElement.dir')==('rtl' if key in ['ar','he','ur','fa'] else 'ltr')
        violations=p.evaluate("""()=>{
          p.audio=false
          let bad=[]
          if(!lessons.every(l=>l[3].every(q=>new Set(q[4].map(ui)).size===3))) bad.push('lesson choices')
          if(!easy.every(x=>ui(x[1]))) bad.push('matching')
          for(let i=0;i<4;i++){
            go(i)
            if (!main.textContent.trim() || /undefined|\\[object Object\\]/.test(main.innerText))bad.push('content '+i)
            if (document.documentElement.scrollWidth>innerWidth+1)bad.push('overflow '+i)
          }
          for(let j=0;j<8;j++){
            start('lesson',j)
            if (!main.querySelector('h3') || main.querySelectorAll('.choice').length!==3)bad.push('quiz')
          }
          go(1)
          for(let k of ['w60220','g𓋹','s8090','stats','about','updates','language']){
            openDetail(k)
            if (!sheet.innerText || /undefined|\\[object Object\\]/.test(sheet.innerText))bad.push(k)
            if(k==='language' && sheet.querySelectorAll('[data-language]').length!==36)bad.push('picker')
            hide()
          }
          if(!sheet.hidden && !overlay.hidden)bad.push('dialog')
          go(0)
          return bad
        }""")
        for width in [320,412,768,1024,1280]:
            p.set_viewport_size({'width':width,'height':800})
            failures=p.evaluate("""()=>{
              let errors=[]
              const head=document.querySelector('.logo').getBoundingClientRect(),act=document.querySelector('.barActions').getBoundingClientRect(),nav=document.querySelector('nav').getBoundingClientRect()
              const overlap=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1
              if(overlap(head,act)|| (innerWidth>1020 && (overlap(head,nav)||overlap(nav,act))))errors.push('header')
              for(let i=0;i<4;i++){go(i);if(document.documentElement.scrollWidth>innerWidth+1)errors.push(i)}
              return errors
            }""")
            if failures:violations.append((width,failures))
        if violations:issues.append((key,violations))
        print(key,'ok' if not violations else violations,flush=True)
        p.close()
    p=test_page('fr-FR')
    p.evaluate("p.stars=11;p.saved=['w60220'];persist()")
    for code,expected in [('ar','ar'),('zh-TW','zh-TW'),('en','en'),('auto','fr')]:
        p.click('[data-do="language"]')
        with p.expect_navigation():
            p.click('[data-language="'+code+'"]')
        assert p.evaluate('LocaleUI.code')==expected
        assert p.evaluate("p.stars===11 && p.saved[0]==='w60220'")
    assert p.evaluate("()=>{lookup('maison');return matchList.some(r=>r[0]==='60220')}") 
    p.close()
    p=test_page('is-IS')
    assert p.evaluate("LocaleUI.code==='en'")
    p.close()
    b.close()
assert not issues,issues[:30]
print('All language, override, fallback, search, layout and saved-progress checks passed.')

