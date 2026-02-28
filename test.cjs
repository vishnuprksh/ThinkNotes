const puppeteer = require('puppeteer');

const delay = ms => new Promise(res => setTimeout(res, ms));

(async () => {
    console.log("Starting script...");
    const browser = await puppeteer.launch({ headless: "new", args: ['--no-sandbox', '--disable-setuid-sandbox'] });
    const page = await browser.newPage();

    let dialogAppeared = false;
    page.on('dialog', async dialog => {
        console.log("DIALOG:", dialog.message());
        dialogAppeared = true;
        await dialog.accept();
    });

    console.log("Navigating to app...");
    await page.goto('https://gen-lang-client-0163057543.web.app', { waitUntil: 'networkidle0' });

    console.log("Waiting for app/login to load...");
    await delay(3000);

    const emailInput = await page.$('input[type="email"]');
    if (emailInput) {
        console.log("Logging in...");
        await page.type('input[type="email"]', 'vishnucheppanam@gmail.com');
        await page.type('input[type="password"]', 'Karee16ara123@');
        await page.click('button[type="submit"]');
        await delay(5000); // Wait for login to complete and vault to load
    } else {
        console.log("Already logged in or no login form.");
    }

    const sessionCountBefore = await page.$$eval('button[title="Delete Session"]', els => els.length);
    console.log("Sessions count before delete:", sessionCountBefore);

    const deleteSessionBtns = await page.$$('button[title="Delete Session"]');
    if (deleteSessionBtns.length > 0) {
        console.log("Clicking delete session button...");

        // Wait for the dialogue logic to finish, we might need a short delay
        let btn = deleteSessionBtns[0];
        await page.evaluate(b => b.click(), btn);

        await delay(4000); // wait for deletion promise

        const sessionCountAfter = await page.$$eval('button[title="Delete Session"]', els => els.length);
        console.log("Sessions count after delete:", sessionCountAfter);
        console.log("Difference:", sessionCountBefore - sessionCountAfter);
    }

    console.log("Done. Closing browser.");
    await browser.close();
})();
