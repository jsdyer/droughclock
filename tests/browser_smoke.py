"""Exercise the static site from a real subpath."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
import threading
root=Path(__file__).resolve().parents[1]
out=root/'browser-checks';out.mkdir(exist_ok=True)
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=root))
threading.Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as p:
        browser=p.chromium.launch()
        page=browser.new_page(viewport={'width':1350,'height':950})
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.route('**/assets/tool-metrics.js',lambda r:r.fulfill(body='',content_type='text/javascript'))
        page.set_default_timeout(7500)
        page.goto(f'http://127.0.0.1:{server.server_port}/dist/#a=5989045&b=5990579&m=2026-11&t=1')
        page.wait_for_selector('#app')
        print(page.locator('#places').inner_text())
        page.screenshot(path=str(out/'desktop.png'))
        assert '18 months' in page.locator('article').first.inner_text()
        assert '23 months' in page.locator('article').last.inner_text()
        page.locator('article').last.locator('button').click()
        assert page.locator('#month').input_value()=='2024-07'
        page.select_option('#threshold','3')
        page.click('#next')
        assert page.locator('#month').input_value()=='2024-08'
        for width in (980,720,390,320):
            page.set_viewport_size({'width':width,'height':880})
            assert page.evaluate('document.documentElement.scrollWidth<=window.innerWidth'),width
        page.set_viewport_size({'width':390,'height':900})
        page.screenshot(path=str(out/'mobile.png'))
        search=page.get_by_role('combobox',name='Community 1').first
        search.fill('moncton')
        page.locator('[role=option]').first.click()
        assert search.input_value()=='Moncton, NB'
        page.get_by_role('button',name='Coast to coast').click()
        page.locator('#calendars .tile').first.click()
        page.locator('#calendars .tile').first.press('ArrowRight')
        assert page.locator('[aria-pressed=true]').count()==2
        page.locator('#calendars').scroll_into_view_if_needed()
        page.screenshot(path=str(out/'calendar.png'))
        with page.expect_download() as dl:page.click('#csv')
        records=dl.value.path().read_text().splitlines()
        assert len(records)>=579 and 'Langley' in records[1] and 'Dartmouth' in records[2]
        assert not errors,errors
        browser.close()
finally:
    server.shutdown()
