import asyncio,sys
from playwright.async_api import async_playwright
async def main():
  cid,needle,out=sys.argv[1],sys.argv[2],sys.argv[3]
  async with async_playwright() as p:
    b=await p.chromium.launch();pg=await b.new_page(viewport={'width':390,'height':760})
    await pg.goto(f'http://localhost:8765/zz_story.html?id={cid}&t=1');await pg.wait_for_timeout(2500)
    for i in range(80):
      t=await pg.evaluate("document.body.innerText")
      if needle in t: break
      await pg.mouse.click(195,600);await pg.wait_for_timeout(350)
    await pg.wait_for_timeout(1800);await pg.screenshot(path=out,clip={'x':0,'y':270,'width':390,'height':160})
    await b.close()
asyncio.run(main())
