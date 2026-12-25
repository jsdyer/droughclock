"""Exercise the static site from a real subpath."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
import os, threading
root=Path(__file__).resolve().parents[1]
out=root/'browser-checks';out.mkdir(exist_ok=True)
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=root))
threading.Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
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
        base=f'http://127.0.0.1:{server.server_port}/dist/'
        shared='#a=5989045&b=5990579&m=2026-11&t=1&edition=2026-11'
        page.goto(base+shared)
        page.wait_for_selector('#verdict')
        assert page.locator('.best').all_text_contents()==['18 months','23 months']
        assert page.locator('.run').all_text_contents()==['18 months','9 months']
        page.locator('.replayRun').last.click()
        page.wait_for_function("document.querySelector('#month').value>'2022-09'")
        page.click('#play')
        paused=page.input_value('#line')
        page.wait_for_timeout(500)
        assert page.input_value('#line')==paused
        page.select_option('#month','2024-07')
        assert page.locator('.run').last.inner_text()=='23 months'
        assert page.locator('#views .scene').last.get_attribute('data-code')=='1'
        assert '2024_07' in page.locator('#evidence a[href$=".tif"]').get_attribute('href')
        with page.expect_download() as dl:page.click('#csv')
        assert len(dl.value.path().read_text().splitlines())==119
        page.click('#advance')
        for i,selector in enumerate(['#options button:last-child','#options button:first-child','#tie',
                                      '#options button:last-child','#options button:first-child']):
            assert page.is_hidden('#views')
            assert page.is_hidden('#places')
            assert page.url.endswith('guess=1')
            page.click(selector)
            assert 'Correct!' in page.inner_text('#answer')
            assert f'{i+1} correct' in page.text_content('#progress')
            assert 'guess' not in page.url and 'score' not in page.url
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            if i<4:page.click('#advance')
        assert '5 of 5' in page.inner_text('#answer')
        page.click('#advance')
        page.click('#tie')
        assert '0 correct' in page.text_content('#progress')
        page.click('#leave')
        assert page.is_visible('#lookup')
        assert 'edition=' not in page.url
        page.get_by_role('button',name='Langley & Halifax').click()
        page.select_option('#month','2023-12')
        assert page.locator('.run').first.inner_text()=='8 months'
        assert page.locator('#views .badge').last.inner_text()=='No label'
        page.select_option('#month','2023-07')
        assert page.locator('#views .badge').last.inner_text()=='Unavailable'
        assert page.locator('.run').last.inner_text()=='No data'
        page.select_option('#month','2023-04')
        assert page.locator('#views .badge').last.inner_text().startswith('D0')
        page.goto(base+shared+'&guess=1')
        page.wait_for_selector('#question')
        for width in (320,390,710,1024):
            page.set_viewport_size({'width':width,'height':860})
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.locator('#options button').last.press('Enter')
        assert 'Kelowna' in page.inner_text('#answer')
        page.click('#leave')
        page.click('#challenge')
        assert page.is_visible('#question')

        assert not errors,errors
        browser.close()
finally:
    server.shutdown()
