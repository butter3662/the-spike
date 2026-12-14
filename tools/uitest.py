import asyncio, re
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 1180, 'height': 820}, has_touch=True, device_scale_factor=2)
        pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
        await pg.goto('http://localhost:3000/'); await pg.wait_for_timeout(2500)
        await pg.screenshot(path='/tmp/menu.png')
        await pg.click('#btnCpu'); await pg.wait_for_timeout(600)
        await pg.screenshot(path='/tmp/serve.png')
        await pg.keyboard.press('l'); await pg.wait_for_timeout(450)
        await pg.keyboard.press('l'); await pg.wait_for_timeout(180)
        await pg.screenshot(path='/tmp/jump.png')
        await pg.keyboard.press('l'); await pg.wait_for_timeout(900)
        await pg.screenshot(path='/tmp/rally.png')
        await pg.wait_for_timeout(2500); await pg.screenshot(path='/tmp/rally2.png')
        pg2 = await ctx.new_page(); pg3 = await ctx.new_page()
        for q in (pg2, pg3): q.on('pageerror', lambda e: errs.append('p ' + str(e)))
        await pg2.goto('http://localhost:3000/'); await pg3.goto('http://localhost:3000/')
        await pg2.click('#roleMB'); await pg2.click('#btnCreate'); await pg2.wait_for_timeout(800)
        code = re.findall(r'\[(\d{4})\] 방 생성', open('/tmp/srv.log').read())[-1]
        await pg3.fill('#code', code); await pg3.click('#btnJoin')
        await pg3.wait_for_timeout(4000); await pg3.screenshot(path='/tmp/online.png')
        print('errors', errs); await b.close()
asyncio.run(main())
