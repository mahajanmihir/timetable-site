import { test, expect, type Page } from '@playwright/test';

async function pickBatch(page: Page, code: string) {
  await page.locator('.batch-chip').click();
  await page.getByLabel('Search batch').fill(code);
  await page.locator('.batch-grid').getByRole('button', {name: code, exact: true}).click();
}

test('phone timetable uses India time and remembers the batch', async ({page}) => {
  // Wednesday in Kolkata while it is still Tuesday in UTC.
  await page.clock.install({time: new Date('2027-01-05T20:00:00Z')});
  await page.goto('/');
  await pickBatch(page, '1B17');
  await expect(page.getByRole('heading', {name: 'Today'})).toBeVisible();
  const practical = page.locator('article').filter({hasText:'H221/B105'});
  for (const value of ['11:20','13:00','UES013','Electrical & Electronics Engineering','Lab','2 slots']) {
    await expect(practical).toContainText(value);
  }
  await page.reload();
  await expect(page.locator('.batch-chip')).toContainText('1B17');
  await page.getByRole('button', {name:'Week',exact:true}).click();
  await expect(page.locator('.pill-switch.cols-5 button')).toHaveText([
    /Mon\s*5/, /Tue\s*2/, /Wed\s*5/, /Thu\s*5/, /Fri\s*2/,
  ]);
  await pickBatch(page, '1A17');
  await page.locator('.pill-switch.cols-5 button').filter({hasText:'Fri'}).click();
  await expect(page.locator('article').filter({hasText:'G325'}).first()).toContainText('UPH013');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('weekend empty state leads to the weekly timetable', async ({page}) => {
  await page.clock.install({time:new Date('2027-01-02T03:00:00Z')});
  await page.goto('/');
  await expect(page.locator('.schedule')).toHaveCount(0);
  await page.locator('.batch-chip').click();
  await page.getByLabel('Search batch').fill('unknown');
  await expect(page.getByText('No matching batches found.')).toBeVisible();
  await page.getByLabel('Search batch').fill('1A17');
  await page.locator('.batch-grid').getByRole('button',{name:'1A17',exact:true}).click();
  await expect(page.getByText('No classes today')).toBeVisible();
  await page.getByRole('button',{name:'View the week'}).click();
  await expect(page.locator('.pill-switch.cols-5 button')).toHaveCount(5);
});

for (const [scenario, now, expected] of [
  ['before first class','04T08:40',['Up next','Chemistry','Starts in 10 min']],
  ['during joined practical','04T14:40',['In class now','Programming for Problem Solving','13:50–15:30','Ends in 50 min']],
  ['between classes','04T11:20',['Up next','Programming for Problem Solving','Starts in 2h 30m']],
  ['after last class','04T17:10',['Up next','Programming for Problem Solving','Starts in 22h 20m']],
  ['Saturday','09T12:00',['Up next','Chemistry','Starts in 1d 20h 50m']],
  ['Sunday','10T12:00',['Up next','Chemistry','Starts in 20h 50m']],
] as const) {
  test('Now and next: ' + scenario, async ({page}) => {
    await page.clock.install();
    await page.goto('/?now=2027-01-' + now);
    await pickBatch(page, '1B17');
    const card = page.getByRole('region',{name:'Now and next'});
    for (const text of expected) await expect(card).toContainText(text);
    if (scenario === 'before first class') {
      await page.clock.fastForward(60000);
      await expect(card).toContainText('Starts in 9 min');
      await page.clock.fastForward(9 * 60000);
      await expect(card).toContainText('In class now');
      await expect(card).toContainText('Ends in 50 min');
    }
  });
}

test('live card uses a distinct dark green per running subject', async ({page}) => {
  await page.clock.install();
  await page.goto('/?now=2027-01-04T08:55');
  await pickBatch(page, '1B17');
  const card = page.locator('.livecard.is-now');
  await expect(card).toContainText('In class now');
  const chemistry = await card.evaluate(el => getComputedStyle(el).backgroundColor);
  await page.goto('/?now=2027-01-04T09:45');
  const energy = await card.evaluate(el => getComputedStyle(el).backgroundColor);
  await page.goto('/?now=2027-01-04T10:35');
  const eee = await card.evaluate(el => getComputedStyle(el).backgroundColor);
  expect(new Set([chemistry, energy, eee]).size).toBe(3);
  for (const color of [chemistry, energy, eee]) {
    const [r,g,b] = color.match(/\d+/g)!.map(Number);
    expect(g).toBeGreaterThan(r);
    expect(g).toBeGreaterThan(b);
    expect(g).toBeLessThan(120); // dark green
  }
});

test('class rows show weighted attendance points in their expand drawer', async ({page}) => {
  await page.clock.install();
  await page.goto('/?now=2027-01-04T08:00');
  await pickBatch(page, '1B17');
  const first = page.locator('article').filter({hasText:'UCB009'}).first();
  await expect(first.locator('.row-drawer')).toContainText('1 pt');
  await expect(first.locator('.row-drawer')).toContainText('Quick mark Present');
  const lab = page.locator('article').filter({hasText:'13:50'}).first();
  await lab.locator('.row-trigger').click();
  await expect(lab.locator('.row-drawer')).toContainText('Combined 2-slot lab session');
  await expect(lab.locator('.row-drawer')).toContainText('2 pts');
  await page.goto('/?now=2027-01-06T08:00');
  await pickBatch(page, '1A17');
  const tutorial = page.locator('article').filter({hasText:'E310'}).first();
  await tutorial.locator('.row-trigger').click();
  await expect(tutorial.locator('.row-drawer')).toContainText('0.5 pts');
});

for (const width of [320, 360, 390, 430, 480]) {
  test(`phone width ${width}px fits cleanly`, async ({page}) => {
    await page.setViewportSize({width, height: 844});
    await page.clock.install();
    await page.goto('/?now=2027-01-04T09:05');
    await pickBatch(page, '1B17');
    await expect(page.locator('.livecard')).toContainText('In class now');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    // The wide stretched desktop layout must not be used on phones.
    expect(await page.locator('.desk-lead').evaluate(el => getComputedStyle(el).display)).toBe('contents');
    // Room and countdown stay on one row of the live card.
    const room = (await page.locator('.room-chip').boundingBox())!;
    const countdown = (await page.locator('.countdown-wrap').boundingBox())!;
    expect(Math.abs(room.y - countdown.y)).toBeLessThan(10);
    // The batch sheet is fully on screen.
    await page.locator('.batch-chip').click();
    const panel = (await page.locator('.sheet-panel').boundingBox())!;
    expect(panel.y).toBeGreaterThanOrEqual(0);
    expect(panel.x + panel.width).toBeLessThanOrEqual(width + 1);
  });
}

test.describe('laptop and desktop', () => {
  test.use({isMobile: false, hasTouch: false, viewport: {width: 1280, height: 800}});

  test('summary goes left and schedule goes right', async ({page}) => {
    await page.clock.install();
    await page.goto('/?now=2027-01-04T09:05');
    await pickBatch(page, '1B17');
    const lead = page.locator('.desk-lead');
    const main = page.locator('.desk-main');
    await expect(lead.locator('.cover')).toContainText('Today');
    await expect(lead.locator('.calendar-note')).toBeVisible();
    await expect(lead.locator('.livecard')).toContainText('In class now');
    await expect(main.locator('.schedule')).toBeVisible();
    const l = (await lead.boundingBox())!;
    const m = (await main.boundingBox())!;
    expect(l.x + l.width).toBeLessThan(m.x);
    expect(await lead.evaluate(el => getComputedStyle(el).position)).toBe('sticky');
    await page.getByRole('button', {name:'Week',exact:true}).click();
    await expect(main.locator('.pill-switch.cols-5')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1280);
  });

  test('split laptop window (665px) keeps both columns balanced', async ({page}) => {
    await page.setViewportSize({width: 665, height: 800});
    await page.clock.install();
    await page.goto('/?now=2027-01-04T09:05');
    await pickBatch(page, '1B17');
    const l = (await page.locator('.desk-lead').boundingBox())!;
    const m = (await page.locator('.desk-main').boundingBox())!;
    expect(l.x + l.width).toBeLessThan(m.x);
    expect(l.width).toBeGreaterThan(230);
    expect(m.width).toBeGreaterThan(230);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(665);
  });
});

test.describe('theme', () => {
  test.use({colorScheme: 'dark'});

  test('starts light by default and remembers the person\'s choice', async ({page}) => {
    await page.goto('/?now=2027-01-04T09:05');
    // Even when the device is in dark mode, a fresh visit starts light.
    expect(await page.locator('html').getAttribute('data-theme')).toBe('light');
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--paper').trim())).toBe('#fffdf5');

    await page.getByRole('button', {name: 'Switch to dark mode'}).click();
    expect(await page.locator('html').getAttribute('data-theme')).toBe('dark');
    expect(await page.evaluate(() => localStorage.getItem('daybook.theme'))).toBe('dark');

    await page.reload();
    expect(await page.locator('html').getAttribute('data-theme')).toBe('dark');
    await expect(page.getByRole('button', {name: 'Switch to light mode'})).toBeVisible();

    await page.getByRole('button', {name: 'Switch to light mode'}).click();
    await page.reload();
    expect(await page.locator('html').getAttribute('data-theme')).toBe('light');
    expect(await page.evaluate(() => localStorage.getItem('daybook.theme'))).toBe('light');
  });
});

test('downloads the selected batch as a full resolution weekly PNG', async ({page}) => {
  await page.goto('/?now=2027-01-04T08:40');
  for (const code of ['1B17', '1X24']) {
    await pickBatch(page, code);
    const pending = page.waitForEvent('download');
    await page.getByRole('button', {name:'Download as PNG'}).click();
    const download = await pending;
    expect(download.suggestedFilename()).toBe(code + '-weekly-timetable.png');
    const stream = await download.createReadStream();
    const chunks = [];
    for await (const chunk of stream!) chunks.push(chunk);
    const png = Buffer.concat(chunks);
    expect(png.subarray(1, 4).toString()).toBe('PNG');
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([4000, 2364]);
  }
});
