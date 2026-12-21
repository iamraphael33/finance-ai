from playwright.sync_api import sync_playwright
import os
with sync_playwright() as p:
 b=p.chromium.launch()
 page=b.new_page(viewport={'width':1360,'height':900})
 page.on('pageerror',lambda e:print(e))
 page.goto('http://127.0.0.1:4183')
 page.wait_for_selector('h1',timeout=4000)
 def shot(i):
  assert page.locator('.stats b').first.inner_text().endswith(['252,40','295,30','295,30','307,80','307,80','307,80'][i])
  print(page.locator('.stats b').first.inner_text())
 shot(0)
 page.get_by_text('Aprovar original').click()
 shot(1)
 page.locator('.row').nth(1).click()
 page.locator('[name=valor]').fill('12,50')
 shot(2)
 page.get_by_text('Salvar correção',exact=True).click()
 shot(3)
 page.locator('.row').last.click()
 shot(4)
 page.get_by_text('Rejeitar',exact=True).click()
 page.get_by_text('Alternar tema').click()
 shot(5)
 for k in ['CSV','Excel']:
  with page.expect_download(timeout=6000) as d:page.get_by_text(k,exact=True).click()
  assert os.path.getsize(d.value.path()) > 100
 b.close()
