import { test, expect } from '@playwright/test';

test('phone timetable uses India time and remembers the batch', async ({page}) => {
  // Wednesday in Kolkata while it is still Tuesday in UTC.
  await page.clock.install({time: new Date('2027-01-05T20:00:00Z')});
  await page.goto('/');
  await page.getByLabel('Your batch').fill(' 1b17 ');
  await page.getByRole('button',{name:'Show timetable'}).click();
  await expect(page.getByRole('heading', {name: 'Wednesday'})).toBeVisible();
  const practical = page.locator('article').filter({hasText:'H221/B105'});
  for (const value of ['11:20','13:00','UES013','Electrical & Electronics Engineering','Practical']) {
    await expect(practical).toContainText(value);
  }
  await page.reload();
  await expect(page.getByLabel('Your batch')).toHaveValue('1B17');
  await page.getByRole('button', {name:'Week',exact:true}).click();
  await expect(page.locator('h2')).toHaveText(['Monday','Tuesday','Wednesday','Thursday','Friday']);
  await page.getByLabel('Your batch').fill('1A17');
  await page.getByLabel('Your batch').press('Enter');
  await expect(page.locator('article').filter({hasText:'G325'}).first()).toContainText('UPH013');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
test('weekend empty state leads to the weekly timetable', async ({page}) => {
  await page.clock.install({time:new Date('2027-01-02T03:00:00Z')});
  await page.goto('/');
  await expect(page.locator('.schedule')).toHaveCount(0);
  await page.getByLabel('Your batch').fill('unknown');
  await page.getByLabel('Your batch').press('Enter');
  await expect(page.locator('#batch-error')).toBeVisible();
  await page.getByLabel('Your batch').fill('1A17');
  await page.getByLabel('Your batch').press('Enter');
  await expect(page.getByText('No classes scheduled for Saturday.')).toBeVisible();
  await page.getByRole('button',{name:'View the week'}).click();
  await expect(page.locator('h2')).toHaveCount(5);
});

for (const [scenario, now, expected] of [
  ['before first class','04T08:40',['Next class','Chemistry','Starts in 10 minutes']],
  ['during joined practical','04T14:40',['Now','Programming for Problem Solving','13:50–15:30','Ends in 50 minutes']],
  ['between classes','04T11:20',['Next class','Programming for Problem Solving','Starts in 2 hours 30 minutes']],
  ['after last class','04T17:10',['Next class','Programming for Problem Solving','Tuesday · 15:30']],
  ['Saturday','09T12:00',['Next class','Chemistry','Monday · 08:50','Starts in 1 day 20 hours 50 minutes']],
  ['Sunday','10T12:00',['Next class','Chemistry','Monday · 08:50','Starts in 20 hours 50 minutes']],
] as const) {
  test('Now and next: ' + scenario, async ({page}) => {
    await page.clock.install();
    await page.goto('/?now=2027-01-' + now);
    await page.getByLabel('Your batch').fill('1B17');
    await page.getByLabel('Your batch').press('Enter');
    const card = page.getByRole('region',{name:'Now and next'});
    for (const text of expected) await expect(card).toContainText(text);
    if (scenario === 'before first class') {
      await page.clock.fastForward(60000);
      await expect(card).toContainText('Starts in 9 minutes');
      await page.clock.fastForward(9 * 60000);
      await expect(card).toContainText('Ends in 50 minutes');
    }
  });
}
