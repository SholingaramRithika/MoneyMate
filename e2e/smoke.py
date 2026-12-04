import asyncio, json, re
from playwright.async_api import async_playwright, expect

BASE = 'http://localhost:4191'  # run: npm run build && npm run preview  (then: python3 e2e/smoke.py)
CHROME = None  # set to a Chromium path, or remove to use Playwright's bundled browser
ARGS = ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage']
LOG = []

def step(msg):
    print('✔', msg, flush=True)
    LOG.append(msg)

csv_path = '/tmp/import-test.csv'
open(csv_path, 'w').write(
    'Date,Description,Amount,Type,Category,Account,Payment method,Reference\r\n'
    '05/03/2026,Metro card top up,200.00,expense,Transport,,UPI,REF-1\r\n'
    '06/03/2026,Netflix,649,expense,Subscriptions,,Credit Card,\r\n'
    '07/03/2026,Metro card top up,200.00,expense,Transport,,UPI,REF-1\r\n'
    '31/02/2026,Broken row,10,expense,,,,\r\n'
)

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=ARGS, headless=True)
        ctx = await browser.new_context(viewport={'width': 1280, 'height': 860}, color_scheme='light')
        page = await ctx.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append('console: ' + m.text) if m.type == 'error' else None)

        # 1. First launch goes to the welcome page
        await page.goto(BASE + '/')
        await page.wait_for_url(re.compile(r'/welcome$'), timeout=15000)
        await expect(page.get_by_role('heading', name=re.compile('Take control of every rupee'))).to_be_visible()
        await page.screenshot(path='/tmp/shot-welcome.png', full_page=True)
        step('first launch redirects to welcome page')

        # 2. Onboarding wizard
        await page.get_by_role('button', name='Get started').click()
        await page.wait_for_url(re.compile(r'/onboarding$'))
        await page.get_by_label('Your name').fill('Asha')
        await page.get_by_role('button', name='Continue').click()
        await page.get_by_label('Balance today').fill('25000')
        await page.get_by_role('button', name='Continue').click()
        await page.get_by_label('Monthly budget').fill('30000')
        await page.get_by_role('button', name='Continue').click()
        await page.get_by_role('button', name='Finish setup').click()
        await page.get_by_role('button', name='Continue').click()
        await page.get_by_role('button', name='Open my dashboard').click()
        await page.wait_for_url(re.compile(r'/$'), timeout=15000)
        await expect(page.get_by_text('₹25,000').first).to_be_visible()
        step('onboarding creates the account and dashboard shows ₹25,000 tracked balance')

        # 3. Add an expense via the add-transaction dialog
        await page.get_by_role('link', name='Add transaction').click()
        await page.locator('#tx-amount').fill('450')
        await page.get_by_role('radio', name='Food & Dining').click()
        await page.locator('#tx-description').fill('Lunch with team')
        await page.get_by_role('button', name='Add expense').click()
        await expect(page.get_by_text('Expense added')).to_be_visible(timeout=8000)
        await page.goto(BASE + '/')
        await expect(page.get_by_text('₹24,550').first).to_be_visible(timeout=8000)
        step('adding an expense updates the tracked balance to ₹24,550')

        # 4. Add a second account in Settings and a transfer
        await page.goto(BASE + '/settings')
        await page.get_by_role('button', name='Add account').first.click()
        await page.locator('#acc-name').fill('UPI wallet')
        await page.locator('#acc-start').fill('500')
        await page.get_by_role('button', name='Save account').click()
        await expect(page.get_by_text('UPI wallet').first).to_be_visible()
        step('second account created in Settings')

        await page.goto(BASE + '/')
        await page.get_by_role('link', name='Add transaction').click()
        await page.locator('button', has_text=re.compile(r'^Transfer$')).first.click()
        await page.locator('#tx-amount').fill('1000')
        await page.locator('#tx-from').select_option(label='Main account')
        await page.locator('#tx-to').select_option(label='UPI wallet')
        await page.get_by_role('button', name='Record transfer').click()
        await expect(page.get_by_role('dialog')).to_have_count(0, timeout=8000)
        # Starting total is 25,000 + 500 = 25,500; minus the 450 lunch = 25,050. The transfer itself adds nothing.
        await page.goto(BASE + '/')
        await expect(page.get_by_text('₹25,050').first).to_be_visible(timeout=8000)
        step('transfer moves ₹1,000 between accounts; overall balance stays at ₹25,050')

        # 5. Reload: data persists
        await page.reload()
        await expect(page.get_by_text('₹25,050').first).to_be_visible(timeout=15000)
        step('data persists after reload')

        # 6. CSV import with a duplicate and a broken row
        await page.goto(BASE + '/import')
        await page.locator('input[type=file]').set_input_files(csv_path)
        await expect(page.get_by_text('Preview')).to_be_visible(timeout=8000)
        await expect(page.get_by_text('Duplicate').first).to_be_visible()
        await expect(page.get_by_text(re.compile('2 ready'))).to_be_visible()
        await page.get_by_role('button', name=re.compile('Import 2 transaction')).click()
        await expect(page.get_by_text(re.compile('Imported 2 transactions'))).to_be_visible(timeout=8000)
        step('CSV import: 2 rows imported, 1 duplicate and 1 invalid row skipped')

        # 7. Screenshots: light desktop, dark desktop, mobile
        await page.goto(BASE + '/')
        await page.wait_for_timeout(600)
        await page.screenshot(path='/tmp/shot-dashboard-light.png', full_page=True)
        await page.evaluate("document.documentElement.classList.add('dark')")
        await page.wait_for_timeout(300)
        await page.screenshot(path='/tmp/shot-dashboard-dark.png', full_page=True)
        mob = await browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
        mp = await mob.new_page()
        await mp.goto(BASE + '/')
        await mp.wait_for_timeout(800)
        await mp.screenshot(path='/tmp/shot-dashboard-mobile.png', full_page=True)
        overflow = await mp.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        step(f'mobile layout horizontal overflow px = {overflow}')

        # 8. Offline: service worker controls the page
        sw = await page.evaluate("navigator.serviceWorker ? navigator.serviceWorker.ready.then(r => !!r.active).catch(() => false) : false")
        step(f'service worker active = {sw}')

        print('\nPAGE ERRORS:', json.dumps(errors[:10], indent=1))
        await browser.close()

asyncio.run(main())
