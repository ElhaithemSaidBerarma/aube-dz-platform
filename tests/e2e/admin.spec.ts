import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { ADMIN_URL, adminLogin } from './helpers';

// One TOTP login for the whole file (Keycloak refuses re-used codes); full reloads then go
// through a silent SSO redirect because the SPA keeps tokens in memory only.
test.describe.configure({ mode: 'serial' });
let ctx: BrowserContext;
let page: Page;

async function go(path: string) {
  await page.goto(`${ADMIN_URL}${path}`);
  await page.waitForURL((u) => u.href.startsWith(ADMIN_URL) && !u.href.includes('/callback'));
  await expect(page.locator('aside nav')).toBeVisible();
}

test.beforeAll(async ({ browser }) => {
  ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  page = await ctx.newPage();
  await adminLogin(page);
});
test.afterAll(async () => ctx?.close());

test('admin: dashboard, review a submission, change status, add a note, export', async () => {
  await expect(page.getByRole('heading', { name: 'لوحة القيادة' })).toBeVisible();
  await page.screenshot({ path: 'var/test-results/admin-dashboard.png', fullPage: true });

  await go('submissions?status=NEW');
  await expect(page.locator('table.adm-table tbody tr').first()).toBeVisible();
  await page.screenshot({ path: 'var/test-results/admin-list.png', fullPage: true });
  await page.locator('table.adm-table tbody tr a').first().click();
  await expect(page.getByRole('tab', { name: 'نظرة عامة' })).toBeVisible();
  await page.screenshot({ path: 'var/test-results/admin-detail.png', fullPage: true });

  await page.getByRole('button', { name: 'تغيير الحالة' }).click();
  await page.getByRole('dialog').getByText('بدء الدراسة').click();
  await page.screenshot({ path: 'var/test-results/admin-status-modal.png' });
  await page.getByRole('dialog').getByRole('button', { name: 'تأكيد' }).click();
  await expect(page.locator('h1').locator('..').getByText('قيد الدراسة')).toBeVisible();

  await page.getByRole('tab', { name: /الملاحظات والاتصالات/ }).click();
  await page.getByRole('button', { name: 'ملاحظة اتصال' }).click();
  await page.getByRole('dialog').locator('textarea').fill('اتصال تجريبي: تم شرح الخطوات القادمة (بيانات وهمية).');
  await page.getByRole('dialog').getByRole('button', { name: 'حفظ' }).click();
  await expect(page.getByText('اتصال تجريبي').first()).toBeVisible();

  await page.getByRole('tab', { name: 'السجل' }).click();
  await expect(page.getByText('تغيير حالة').first()).toBeVisible();
  await page.screenshot({ path: 'var/test-results/admin-history.png', fullPage: true });

  await go('submissions');
  await page.getByRole('button', { name: 'تصدير Excel' }).click();
  await page.getByRole('dialog').getByText('أتعهد باحترام هذه القواعد').click();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('dialog').getByRole('button', { name: /تصدير/ }).click()]);
  expect(download.suggestedFilename()).toMatch(/^aube-export-.*\.xlsx$/);
});

test('admin: French interface; accepting an expert requires the interview confirmation', async () => {
  await page.getByRole('button', { name: 'FR', exact: true }).click();
  await page.getByRole('link', { name: 'Tableau de bord' }).click();
  await expect(page.getByRole('heading', { name: 'Tableau de bord' })).toBeVisible();
  await go('submissions?q=expert-');
  await expect(page.locator('table.adm-table tbody tr a').first()).toBeVisible();
  await page.locator('table.adm-table tbody tr a').first().click();
  await page.getByRole('button', { name: 'Changer le statut' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('radio').first()).toBeVisible();
  if (await dialog.getByText("Mettre à l'étude").count()) {
    await dialog.getByText("Mettre à l'étude").click();
    await dialog.getByRole('button', { name: 'Confirmer' }).click();
    await expect(dialog).toHaveCount(0);
    await page.getByRole('button', { name: 'Changer le statut' }).click();
  }
  await dialog.getByText('Accepter', { exact: true }).click();
  await expect(dialog.getByText('Entretien réalisé')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Confirmer' })).toBeDisabled();
  await page.screenshot({ path: 'var/test-results/admin-interview-fr.png' });
  await dialog.getByRole('button', { name: 'Annuler' }).click();
  await page.getByRole('button', { name: 'AR', exact: true }).click();
});

test('admin: pages list, Puck editor (RTL canvas) and form builder open', async () => {
  await go('pages');
  await expect(page.getByText('/about/').first()).toBeVisible();
  await page.locator('a[href$="/pages/' + '"]').count();
  await page.getByText('/about/').first().locator('xpath=ancestor::td').locator('a').click();
  await expect(page.locator('.aube-puck')).toBeVisible();
  await page.waitForTimeout(4000);
  await page.screenshot({ path: 'var/test-results/admin-page-editor.png' });
  await go('forms');
  await page.getByRole('link', { name: 'تحرير النموذج' }).nth(1).click();
  await expect(page.getByText('الخطوات')).toBeVisible();
  await page.screenshot({ path: 'var/test-results/admin-form-builder.png' });
});
