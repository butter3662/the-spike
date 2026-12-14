import asyncio, sys
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 1180, 'height': 820}, has_touch=True)
        pg = await ctx.new_page()
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
        await pg.goto('http://localhost:3000/')
        await pg.wait_for_timeout(1500)
        await pg.screenshot(path='/tmp/menu.png')
        await pg.click('#btnCpu')
        await pg.wait_for_timeout(500)
        await pg.screenshot(path='/tmp/serve.png')
        await pg.keyboard.press('l')  # 서브
        await pg.wait_for_timeout(2600)
        await pg.screenshot(path='/tmp/rally.png')
        # 온라인: 방 만들기 + 참가
        pg2 = await ctx.new_page(); pg3 = await ctx.new_page()
        pg2.on('pageerror', lambda e: errs.append('p2 ' + str(e)))
        pg3.on('pageerror', lambda e: errs.append('p3 ' + str(e)))
        await pg2.goto('http://localhost:3000/'); await pg3.goto('http://localhost:3000/')
        await pg2.fill('#name', '재율팀'); await pg2.click('#btnCreate')
        await pg2.wait_for_timeout(800)
        code = await pg2.evaluate("document.querySelector('canvas') && (window._c || '')")
        import re
        log = open('/tmp/srv.log').read()
        code = re.findall(r'\[(\d{4})\] 방 생성', log)[-1]
        await pg3.fill('#name', '친구팀'); await pg3.fill('#code', code); await pg3.click('#btnJoin')
        await pg3.wait_for_timeout(3000)
        await pg3.screenshot(path='/tmp/online.png')
        print('code', code, 'errors', errs)
        await b.close()

asyncio.run(main())
