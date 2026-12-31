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
  await page.getByRole('combobox', { name: 'リスト選択', exact: true }).selectOption(topic.id);
  await page.getByRole('textbox', { name: 'お題名', exact: true }).fill('投票のお題');
  await page.getByRole('textbox', { name: 'プレイヤー名', exact: true }).fill('主催');
  await page.getByRole('spinbutton', { name: '各チームの獲得項目数', exact: true }).fill('1');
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
  await page.getByRole('textbox', { name: 'プレイヤー名', exact: true }).fill(name);
  await page.getByRole('button', { name: '参加する' }).click();
  await expect(page.getByRole('heading', { name: 'ドラフト待機室' })).toBeVisible();
  return page;
}

async function choose(page: Page, candidate: string): Promise<void> {
  await page.getByRole('radio', { name: candidate, exact: true }).check();
  await page.getByRole('button', { name: '指名を確定' }).click();
}

async function vote(page: Page, teamName: string): Promise<void> {
  const button = page.getByRole('button', { name: `${teamName}に投票`, exact: true });
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
}

async function expectPickHistory(page: Page, playerName: string, candidate: string): Promise<void> {
  await page.getByRole('button', { name: `${playerName}の第1巡の指名履歴、${candidate}`, exact: true }).click();
  const dialog = page.getByRole('dialog', { name: `${playerName}の指名履歴（第1巡）`, exact: true });
  const attempts = dialog.getByRole('listitem');
  await expect(attempts).toHaveCount(1);
  await expect(attempts).toContainText('初回指名');
  await expect(attempts).toContainText(candidate);
  await expect(attempts).toContainText('獲得');
  await dialog.getByRole('button', { name: '閉じる', exact: true }).click();
  await expect(dialog).toBeHidden();
}

test('ドラフト後に参加者と公開閲覧者がプレイヤー名を押して投票し、主催者が締め切ると順位が出る', async ({ page: host, browser }) => {
  await createRoom(host);
  const inviteUrl = await invite(host);
  const guest = await join(browser, inviteUrl, '参加者');

  await host.getByRole('button', { name: 'ドラフトを開始' }).click();
  await expect(guest.getByRole('heading', { name: '第1巡', exact: true })).toBeVisible();
  await choose(host, '青木');
  await choose(guest, '伊藤');

  for (const page of [host, guest]) {
    await expect(page.getByRole('heading', { name: '投票', exact: true })).toBeVisible();
  }

  // A non-participant opens the same room URL with no stored credentials.
  const viewer = await (await browser.newContext()).newPage();
  await viewer.goto(host.url());
  await expect(viewer.getByRole('heading', { name: '投票', exact: true })).toBeVisible();
  await expect(viewer.getByText('青木', { exact: true })).toBeVisible();
  await expectPickHistory(viewer, '主催', '青木');

  // Participants cannot vote for their own team; only the host can close voting.
  await expect(host.getByText('自分のチームには投票できません')).toBeVisible();
  await expect(host.getByRole('button', { name: '主催に投票', exact: true })).toHaveCount(0);
  await expect(guest.getByRole('button', { name: '投票を締め切る' })).toHaveCount(0);
  await expect(viewer.getByRole('button', { name: '投票を締め切る' })).toHaveCount(0);

  // Two votes for 主催 (public viewer + guest) and one for 参加者 (host).
  await vote(viewer, '主催');
  await vote(guest, '主催');
  await vote(host, '参加者');
  await expect(host.getByText('現在 3票')).toBeVisible();

  await host.getByRole('button', { name: '投票を締め切る' }).click();

  for (const page of [host, guest, viewer]) {
    await expect(page.getByRole('heading', { name: '結果発表', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: /に投票$/u })).toHaveCount(0);
    // Medals stand in for the rank text, so the rank is read from their alt text.
    const columns = page.getByRole('columnheader');
    const winner = columns.first();
    await expect(winner).toHaveAccessibleName('主催のチーム');
    await expect(winner.getByRole('img', { name: '1位', exact: true })).toBeVisible();
    await expect(winner).toContainText('2票');
    const runnerUp = columns.nth(1);
    await expect(runnerUp).toHaveAccessibleName('参加者のチーム');
    await expect(runnerUp.getByRole('img', { name: '2位', exact: true })).toBeVisible();
    await expect(runnerUp).toContainText('1票');
    await expectPickHistory(page, '参加者', '伊藤');
  }
});
