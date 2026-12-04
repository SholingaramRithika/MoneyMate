"""
Browser test for the transaction review queue (Stage 2).
Run against the production build: npm run build && npm run preview, then python3 e2e/review_flow.py
Checks that a pasted payment does not change the balance until approved, that approval changes it exactly once,
and that a repeat of the same notification is recognised as already known.
"""
import asyncio, re, datetime
TODAY = datetime.date.today().strftime('%d %b %Y')  # the notification must not be dated in the future
from playwright.async_api import async_playwright, expect

BASE = 'http://localhost:4191'

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True, args=['--no-sandbox', '--disable-dev-shm-usage'])
        page = await (await browser.new_context(viewport={'width': 1280, 'height': 860})).new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))

        await page.goto(BASE + '/welcome')
        await page.get_by_role('button', name='Get started').click()
        await page.get_by_label('Your name').fill('Review Test')
        await page.get_by_role('button', name='Continue').click()
        await page.get_by_label('Balance today').fill('25000')
        await page.get_by_role('button', name='Continue').click()
        await page.get_by_role('button', name='Skip').first.click()
        await page.get_by_role('button', name='Finish setup').click()
        await page.get_by_role('button', name='Continue').click()
        await page.get_by_role('button', name='Open my dashboard').click()
        await page.wait_for_url(re.compile(r'/$'))
        await expect(page.get_by_text('₹25,000').first).to_be_visible(timeout=10000)
        print('✔ starting balance ₹25,000')

        await page.goto(BASE + '/review')
        await page.locator('#paste-text').fill(f'You paid ₹320.00 to Blinkit on {TODAY} via UPI. Ref 9988776655')
        await page.get_by_role('button', name=re.compile('Check and add')).click()
        await expect(page.get_by_text('Added to Waiting for review.')).to_be_visible(timeout=8000)
        await expect(page.get_by_text('Blinkit').first).to_be_visible()
        print('✔ pasted payment appears in Waiting for review')

        await page.goto(BASE + '/')
        await expect(page.get_by_text('₹25,000').first).to_be_visible(timeout=8000)
        print('✔ balance is still ₹25,000 while the payment is pending')

        await page.goto(BASE + '/review')
        await page.get_by_role('button', name='Approve', exact=True).first.click()
        await page.get_by_role('button', name='Approve and add').click()
        await expect(page.get_by_text('Added to your transactions')).to_be_visible(timeout=8000)
        await page.goto(BASE + '/')
        await expect(page.get_by_text('₹24,680').first).to_be_visible(timeout=8000)
        print('✔ approval changes the balance once: ₹24,680')

        await page.goto(BASE + '/review')
        await page.locator('#paste-text').fill(f'You paid ₹320.00 to Blinkit on {TODAY} via UPI. Ref 9988776655')
        await page.get_by_role('button', name=re.compile('Check and add')).click()
        await expect(page.get_by_text(re.compile('Already known'))).to_be_visible(timeout=8000)
        print('✔ repeating an approved payment is recognised as already known')

        await page.locator('#paste-text').fill('Payment of ₹600 to Zomato is pending. Ref 1122334455')
        await page.get_by_role('button', name=re.compile('Check and add')).click()
        await expect(page.get_by_text(re.compile('still pending'))).to_be_visible(timeout=8000)
        print('✔ pending payment is rejected by the parser')

        await page.goto(BASE + '/')
        await expect(page.get_by_text('₹24,680').first).to_be_visible(timeout=8000)
        print('✔ balance still ₹24,680 after rejected input')
        print('PAGE ERRORS:', errors or 'none')
        await browser.close()

asyncio.run(main())
