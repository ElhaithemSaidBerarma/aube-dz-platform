import { expect, test, type Page } from '@playwright/test';

/** Submit the Trainer form on a 360 px phone, in Arabic and in French (acceptance: "A complete form can be filled on a 360 px phone"). */
async function fillTrainer(page: Page, lang: 'ar' | 'fr') {
  await page.goto(`/${lang}/apply/trainer/`);
  await expect(page.locator('[data-field="full_name"] input')).toBeVisible();
  const started = Date.now();
  // step 1 — contact (applicant abroad: France, no wilaya)
  await page.locator('[data-field="full_name"] input').fill(lang === 'ar' ? 'مكوّن تجريبي' : 'Formateur Fictif');
  await page.locator('[data-field="email"] input').fill(`e2e-${lang}-${Date.now()}@example.test`);
  await page.locator('[data-field="phone"] select').selectOption('FR');
  await page.locator('[data-field="phone"] input').fill('612345678');
  await page.locator('[data-field="country_of_residence"] select').selectOption('FR');
  await expect(page.locator('[data-field="wilaya_id"]')).toHaveCount(0);
  await page.locator('[data-field="city"] input').fill('Lyon');
  await page.locator('[data-field="preferred_channel"] input').nth(1).check();
  await page.getByRole('button', { name: lang === 'ar' ? 'التالي' : 'Suivant' }).click();
  // step 2 — training
  await page.locator('[data-field="training_topics"] textarea').fill(lang === 'ar' ? 'التسيير والتسويق الرقمي للمؤسسات الصغيرة' : 'Gestion et marketing digital pour TPE');
  await page.locator('[data-field="training_experience_years"] input').fill('6');
  await page.locator('[data-field="qualifications"] textarea').fill('Master (fictif)');
  await page.locator('[data-field="formats"] button').first().click();
  await page.locator('[data-field="languages"] button').nth(1).click();
  await page.locator('[data-field="availability"] input').first().check();
  await page.getByRole('button', { name: lang === 'ar' ? 'التالي' : 'Suivant' }).click();
  // step 3 — documents (optional)
  await page.getByRole('button', { name: lang === 'ar' ? 'التالي' : 'Suivant' }).click();
  // review
  await page.locator('[data-field="privacy_ack"] input').check();
  await page.locator('[data-field="accuracy_declaration"] input').check();
  await page.screenshot({ path: `var/test-results/public-review-${lang}.png`, fullPage: true });
  const wait = 21_000 - (Date.now() - started); // minimum fill time (anti-spam)
  if (wait > 0) await page.waitForTimeout(wait);
  await page.getByRole('button', { name: lang === 'ar' ? 'إرسال الطلب' : 'Envoyer la demande' }).click();
  await expect(page.getByRole('status')).toContainText(/AUBE-\d{4}-[0-9A-Z]{6}/, { timeout: 60_000 });
  await page.screenshot({ path: `var/test-results/public-confirmation-${lang}.png`, fullPage: true });
}

test('trainer form — Arabic, mobile 360', async ({ page }) => fillTrainer(page, 'ar'));
test('trainer form — French, mobile 360', async ({ page }) => fillTrainer(page, 'fr'));

test('home page renders with brand, WhatsApp and no prices', async ({ page }) => {
  await page.goto('/ar/');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('a[href^="https://wa.me/213654880040"]').first()).toBeVisible();
  const body = await page.content();
  expect(body).not.toMatch(/\d\s?(DA|DZD|دج)(?![A-Za-z])/);
  expect(body).not.toMatch(/fonts\.googleapis|cdn\.tailwindcss/);
  await page.screenshot({ path: 'var/test-results/public-home-ar-mobile.png', fullPage: true });
});
