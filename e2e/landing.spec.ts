import { expect, test } from '@playwright/test';

const candidateNames = 'そうめん\nかき氷\nすいか\nアイス';

test('非公開のリストを保存し、再読み込み後に選んでルームを作成できる', async ({ page, browser }) => {
  const title = `夏に食べたいもの ${crypto.randomUUID()}`;
  let roomRequests = 0;
  page.on('request', request => { if (request.method() === 'POST' && new URL(request.url()).pathname === '/api/rooms') roomRequests++; });
  await page.goto('/');
  await page.getByRole('button', { name: 'リスト作成', exact: true }).click();
  await page.getByRole('textbox', { name: 'リスト名', exact: true }).fill(title);
  await page.getByRole('textbox', { name: '候補の名前', exact: true }).fill(candidateNames);
  await expect(page.getByLabel('公開する')).not.toBeChecked();
  await expect(page.getByRole('textbox', { name: 'プレイヤー名', exact: true })).not.toBeVisible();
  await page.getByRole('button', { name: 'リストを保存', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('リストを保存しました');
  expect(roomRequests).toBe(0);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'リスト作成', exact: true })).toBeFocused();
  await page.reload();
  await page.getByRole('button', { name: 'ルーム作成', exact: true }).click();
  await page.getByRole('combobox', { name: 'リスト選択', exact: true }).selectOption({ label: title });
  await expect(page.getByRole('region', { name: '選択中のリストの候補' })).toContainText('そうめん');
  await expect(page.getByRole('textbox', { name: '候補の名前', exact: true })).not.toBeVisible();

  const stranger = await browser.newContext();
  try {
    const guest = await stranger.newPage();
    await guest.goto('/');
    await guest.getByRole('button', { name: 'ルーム作成', exact: true }).click();
    await expect(guest.getByRole('combobox', { name: 'リスト選択', exact: true }).getByRole('option', { name: title, exact: true })).toHaveCount(0);
  } finally { await stranger.close(); }

  await page.getByRole('textbox', { name: 'お題名', exact: true }).fill(title);
  await page.getByRole('textbox', { name: 'プレイヤー名', exact: true }).fill('リストの作成者');
  await page.getByRole('spinbutton', { name: '各チームの獲得項目数', exact: true }).fill('1');
  await page.getByRole('button', { name: '会議を作成', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'ドラフト待機室' })).toBeVisible();
  await expect(page.locator('.room-topic')).toContainText(title);
  expect(roomRequests).toBe(1);
});

test('公開したリストは別のブラウザからも選択できる', async ({ page, browser }) => {
  const title = `公開のリスト ${crypto.randomUUID()}`;
  await page.goto('/');
  await page.getByRole('button', { name: 'リスト作成', exact: true }).click();
  await page.getByRole('textbox', { name: 'リスト名', exact: true }).fill(title);
  await page.getByRole('textbox', { name: '候補の名前', exact: true }).fill(candidateNames);
  await page.getByLabel('公開する').check();
  await page.getByRole('button', { name: 'リストを保存', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('リストを保存しました');
  const context = await browser.newContext();
  try {
    const guest = await context.newPage();
    await guest.goto('/');
    await guest.getByRole('button', { name: 'ルーム作成', exact: true }).click();
    await guest.getByRole('combobox', { name: 'リスト選択', exact: true }).selectOption({ label: title });
    await expect(guest.getByRole('region', { name: '選択中のリストの候補' })).toContainText('かき氷');
    await guest.getByRole('textbox', { name: 'お題名', exact: true }).fill('公開のお題');
    await guest.getByRole('textbox', { name: 'プレイヤー名', exact: true }).fill('別の作成者');
    await guest.getByRole('button', { name: '会議を作成', exact: true }).click();
    await expect(guest.getByRole('heading', { name: 'ドラフト待機室' })).toBeVisible();
  } finally { await context.close(); }
});

test('リストがないときの案内と一覧取得失敗からの再試行', async ({ page }) => {
  let failed = true;
  await page.route('**/api/topics', route => failed
    ? route.fulfill({ status: 503, json: { error: 'リストを取得できませんでした。' } })
    : route.fulfill({ json: [] }));
  await page.goto('/');
  await page.getByRole('button', { name: 'ルーム作成', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('リストを取得できませんでした');
  failed = false;
  await page.getByRole('button', { name: '再読み込み' }).click();
  await expect(page.getByText('選べるリストがまだありません。')).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'リスト選択', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'リストを作成する' }).click();
  await expect(page.getByRole('textbox', { name: 'リスト名', exact: true })).toBeFocused();
});

test('トップと作成フォームがPC・スマホに収まりフォントとアイコンを読み込める', async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  for (const viewport of [{ width: 1519, height: 1035 }, { width: 390, height: 844 }, { width: 320, height: 568 }]) {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    await expect(page.getByRole('heading', { name: 'ドラフト', exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const github = page.getByRole('link', { name: 'GitHubでソースコードを見る' });
    await expect(github).toHaveAttribute('href', 'https://github.com/hanjyou0811/draft_app');
    await expect(github).toBeInViewport();
    expect(await github.locator('img').evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
    expect(await page.evaluate(() => document.fonts.check('32px "Dela Gothic One"', 'ドラフト'))).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`landing-${viewport.width}.png`), fullPage: true });
    await page.getByRole('button', { name: 'ルーム作成', exact: true }).click();
    await expect(page.getByRole('textbox', { name: 'プレイヤー名', exact: true })).toBeFocused();
    await page.getByRole('button', { name: '会議を作成', exact: true }).scrollIntoViewIfNeeded();
    await expect(page.getByRole('button', { name: '会議を作成', exact: true })).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`room-form-${viewport.width}.png`), fullPage: true });
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'リスト作成', exact: true }).click();
    await expect(page.getByRole('textbox', { name: 'リスト名', exact: true })).toBeFocused();
    await expect(page.getByLabel('公開する')).not.toBeChecked();
    await page.screenshot({ path: testInfo.outputPath(`topic-form-${viewport.width}.png`), fullPage: true });
  }
  expect(errors).toEqual([]);
});

test('公開のリストの候補を編集して別の非公開リストとして保存し、元のリストを変えない', async ({ page, request }, testInfo) => {
  const owner = crypto.randomUUID() + crypto.randomUUID();
  const sourceTitle = `コピー元 ${crypto.randomUUID()}`;
  const sourceResponse = await request.post('/api/topics', {
    headers: { 'x-topic-owner': owner },
    data: { title: sourceTitle, names: '青木\n伊藤\n上田', isPublic: true },
  });
  expect(sourceResponse.status()).toBe(201);
  const source = await sourceResponse.json() as { id: string };
  const privateTitle = `コピー対象外 ${crypto.randomUUID()}`;
  await request.post('/api/topics', { headers: { 'x-topic-owner': owner }, data: { title: privateTitle, names: '非公開候補' } });
  const newTitle = `新しいリスト ${crypto.randomUUID()}`;
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'リスト作成', exact: true }).click();
  await page.getByRole('textbox', { name: 'リスト名', exact: true }).fill(newTitle);
  await page.getByRole('textbox', { name: '候補の名前', exact: true }).fill('入力中の候補');
  await page.getByRole('button', { name: 'リストコピー 未選択', exact: true }).click();
  await page.getByRole('button', { name: sourceTitle, exact: true }).click();
  await expect(page.locator('#topic-candidates')).toHaveValue('入力中の候補');
  await expect(page.getByRole('button', { name: privateTitle, exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: '候補をコピー', exact: true }).click();
  await expect(page.getByRole('textbox', { name: '候補の名前', exact: true })).toHaveValue('青木\n伊藤\n上田');
  await expect(page.getByRole('textbox', { name: '候補の名前', exact: true })).toBeFocused();
  await expect(page.getByRole('textbox', { name: 'リスト名', exact: true })).toHaveValue(newTitle);
  await expect(page.getByLabel('公開する')).not.toBeChecked();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('copy-topic-390.png'), fullPage: true });
  await page.getByRole('textbox', { name: '候補の名前', exact: true }).fill('青木\n伊藤\n追加候補');
  const savedResponse = page.waitForResponse(response => response.request().method() === 'POST' && new URL(response.url()).pathname === '/api/topics');
  await page.getByRole('button', { name: 'リストを保存', exact: true }).click();
  const saved = await (await savedResponse).json() as { id: string; candidates: string[]; isPublic: boolean };
  await expect(page.getByRole('status')).toContainText('リストを保存しました');
  expect(saved.id).not.toBe(source.id);
  expect(saved.candidates).toEqual(['青木', '伊藤', '追加候補']);
  expect(saved.isPublic).toBe(false);
  const originals = await (await request.get('/api/topics', { headers: { 'x-topic-owner': owner } })).json() as Array<{ id: string; candidates: string[] }>;
  expect(originals.find(topic => topic.id === source.id)?.candidates).toEqual(['青木', '伊藤', '上田']);
  expect(originals.some(topic => topic.id === saved.id)).toBe(false);
});

test('コピー元の読み込み失敗を再試行でき、公開のリストがなくても手入力できる', async ({ page }) => {
  let failed = true;
  await page.route('**/api/topics', route => failed
    ? route.fulfill({ status: 503, json: { error: 'コピー元を読み込めませんでした。' } })
    : route.fulfill({ json: [] }));
  await page.goto('/');
  await page.getByRole('button', { name: 'リスト作成', exact: true }).click();
  await page.getByRole('button', { name: 'リストコピー 未選択', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('コピー元を読み込めませんでした');
  failed = false;
  await page.getByRole('button', { name: '再読み込み', exact: true }).click();
  await expect(page.getByText('公開されているリストはまだありません。')).toBeVisible();
  await page.getByRole('button', { name: 'リスト作成に戻る', exact: true }).click();
  await page.getByRole('textbox', { name: 'リスト名', exact: true }).fill('手入力のリスト');
  await page.getByRole('textbox', { name: '候補の名前', exact: true }).fill('候補 A\n候補 B');
  await expect(page.getByRole('button', { name: 'リストを保存', exact: true })).toBeEnabled();
});


test('複数のリストから重複を除いてすべての候補をコピーする', async ({ page, request }) => {
  const prefix = crypto.randomUUID();
  const owner = crypto.randomUUID() + crypto.randomUUID();
  for (const [title, names] of [['A', 'りんご\nみかん'], ['B', 'みかん\nぶどう']]) {
    const response = await request.post('/api/topics', { headers: { 'x-topic-owner': owner }, data: { title: prefix + title, names, isPublic: true } });
    expect(response.status()).toBe(201);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'リスト作成', exact: true }).click();
  await page.getByRole('textbox', { name: '候補の名前', exact: true }).fill('入力中');
  await page.getByRole('button', { name: 'リストコピー 未選択', exact: true }).click();
  const copy = page.getByRole('button', { name: '候補をコピー', exact: true });
  await expect(copy).toBeDisabled();
  const choices = page.getByRole('button', { name: new RegExp(prefix + '[AB]$') });
  const firstTitle = await choices.first().evaluate(button => button.textContent?.trim());
  await choices.last().click();
  await choices.first().focus();
  await page.keyboard.press('Space');
  await expect(page.locator('#topic-candidates')).toHaveValue('入力中');
  await copy.click();
  await expect(page.getByRole('textbox', { name: '候補の名前', exact: true })).toHaveValue(firstTitle === prefix + 'A' ? 'りんご\nみかん\nぶどう' : 'みかん\nぶどう\nりんご');
  await expect(page.getByRole('textbox', { name: 'リスト名', exact: true })).toHaveValue('');
  await expect(page.getByLabel('公開する')).not.toBeChecked();
  await page.getByRole('button', { name: 'リストコピー 2件', exact: true }).click();
  await expect(page.getByRole('radio', { name: '共通する候補', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: prefix + 'B', exact: true }).click();
  await copy.click();
  await expect(page.getByRole('textbox', { name: 'リスト名', exact: true })).toHaveValue('');
  await expect(page.getByRole('textbox', { name: '候補の名前', exact: true })).toHaveValue('りんご\nみかん');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('500項目を超える和集合は案内を表示し、切り捨てず編集できる', async ({ page, request }) => {
  const prefix = crypto.randomUUID();
  for (const [title, names] of [['many', Array.from({ length: 500 }, (_, i) => `候補${i}`).join('\n')], ['extra', '追加候補']]) {
    const response = await request.post('/api/topics', { headers: { 'x-topic-owner': crypto.randomUUID() + crypto.randomUUID() }, data: { title: prefix + title, names, isPublic: true } });
    expect(response.status()).toBe(201);
  }
  await page.goto('/');
  await page.getByRole('button', { name: 'リスト作成', exact: true }).click();
  await page.getByRole('button', { name: 'リストコピー 未選択', exact: true }).click();
  await page.getByRole('button', { name: prefix + 'many', exact: true }).click();
  await page.getByRole('button', { name: prefix + 'extra', exact: true }).click();
  await expect(page.getByText('候補が500項目を超えています。コピー後、保存する前に500項目以下に減らしてください。')).toBeVisible();
  await page.getByRole('button', { name: '候補をコピー', exact: true }).click();
  expect((await page.getByRole('textbox', { name: '候補の名前', exact: true }).inputValue()).split('\n')).toHaveLength(501);
  await page.getByRole('textbox', { name: '候補の名前', exact: true }).fill('編集した候補');
  await expect(page.getByRole('textbox', { name: '候補の名前', exact: true })).toHaveValue('編集した候補');
});
