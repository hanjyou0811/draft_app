import { expect, test, type Browser, type Page } from '@playwright/test';

async function createRoom(page: Page): Promise<void> {
  const created = await page.request.post('/api/topics', {
    headers: { 'x-topic-owner': crypto.randomUUID() + crypto.randomUUID() },
    data: { title: `投票のお題 ${crypto.randomUUID()}`, names: '青木\n伊藤\n上田\n遠藤', isPublic: true },
  });
  expect(created.status()).toBe(201);
  const topic = await created.json() as { id: string };
  await page.goto('/');
  await page.getByRole('button', { name: 'ルーム作成', exact: true }).click();
  await page.getByLabel('リスト選択', { exact: true }).selectOption(topic.id);
  await page.getByLabel('お題名', { exact: true }).fill('投票のお題');
  await page.getByLabel('プレイヤー名').fill('主催');
  await page.getByLabel('各チームの獲得項目数', { exact: true }).fill('1');
  await page.getByRole('button', { name: '会議を作成' }).click();
  await expect(page).toHaveURL(/\/room\/[^/]+$/u);
  await expect(page.getByRole('heading', { name: 'ドラフト待機室' })).toBeVisible();
}

async function invite(host: Page): Promise<string> {
  await host.getByRole('tab', { name: '招待URL', exact: true }).click();
  await host.getByRole('button', { name: '表示する', exact: true }).click();
  const input = host.getByRole('textbox', { name: '招待URL', exact: true });
  await expect(input).toHaveValue(/\/invite\//u);
  const url = await input.inputValue();
  await host.getByRole('tab', { name: /参加者/ }).click();
  return url;
}

async function join(browser: Browser, inviteUrl: string, name: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto(inviteUrl);
  await page.getByLabel('プレイヤー名').fill(name);
  await page.getByRole('button', { name: '参加する' }).click();
  await expect(page.getByRole('heading', { name: 'ドラフト待機室' })).toBeVisible();
  return page;
}

async function choose(page: Page, candidate: string): Promise<void> {
  await page.getByRole('radio', { name: candidate, exact: true }).check();
  await page.getByRole('button', { name: '指名を確定' }).click();
}

test('ドラフト後に参加者と公開閲覧者が投票し、主催者が締め切ると順位が確定する', async ({ page: host, browser }) => {
  await createRoom(host);
  const inviteUrl = await invite(host);
  const guest = await join(browser, inviteUrl, '参加者');

  await host.getByRole('button', { name: 'ドラフトを開始' }).click();
  await expect(guest.getByRole('heading', { name: '第1巡', exact: true })).toBeVisible();
  await choose(host, '青木');
  await choose(guest, '伊藤');

  for (const page of [host, guest]) {
    await expect(page.getByRole('heading', { name: '投票受付中' })).toBeVisible();
  }

  // A non-participant opens the same room URL with no stored credentials.
  const roomUrl = host.url();
  const viewer = await (await browser.newContext()).newPage();
  await viewer.goto(roomUrl);
  await expect(viewer.getByRole('heading', { name: '投票受付中' })).toBeVisible();
  await expect(viewer.getByText('青木', { exact: true })).toBeVisible();

  // Host cannot vote for their own team.
  await expect(host.getByText('自分のチームには投票できません')).toBeVisible();

  // Two votes for 主催 (guest + public viewer) and one for 参加者 (host).
  await viewer.getByRole('button', { name: '主催に投票', exact: true }).click();
  await expect(viewer.getByRole('button', { name: '投票中', exact: true })).toBeVisible();
  await guest.getByRole('button', { name: '主催に投票', exact: true }).click();
  await host.getByRole('button', { name: '参加者に投票', exact: true }).click();

  // Host closes voting; the ranking is revealed to everyone, including the public viewer.
  await host.getByRole('button', { name: /投票を締め切って結果を発表/ }).click();

  for (const page of [host, guest, viewer]) {
    await expect(page.getByRole('heading', { name: 'ドラフト完了' })).toBeVisible();
    const winner = page.locator('.voting-card--winner');
    await expect(winner).toContainText('主催のチーム');
    await expect(winner).toContainText('1位');
    await expect(winner).toContainText('2票');
  }
});
