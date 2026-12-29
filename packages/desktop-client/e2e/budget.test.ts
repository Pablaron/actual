import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import type { BudgetPage } from './page-models/budget-page';
import { ConfigurationPage } from './page-models/configuration-page';

test.describe('Budget', () => {
  let page: Page;
  let configurationPage: ConfigurationPage;
  let budgetPage: BudgetPage;

  test.beforeEach(async ({ browser }) => {
    page = await browser.newPage();
    configurationPage = new ConfigurationPage(page);

    await page.goto('/');
    budgetPage = await configurationPage.createTestFile();

    // Move mouse to corner of the screen;
    // sometimes the mouse hovers on a budget element thus rendering an input box
    // and this breaks screenshot tests
    await page.mouse.move(0, 0);
  });

  test.afterEach(async () => {
    await page?.close();
  });

  test('renders the summary information: available funds, overspent, budgeted and for next month', async () => {
    await budgetPage.showSeveralMonths();
    const summary = budgetPage.budgetSummary.first();

    await expect(summary.getByText('Available funds')).toBeVisible({
      timeout: 10000,
    });
    await expect(summary.getByText(/^Overspent in /)).toBeVisible();
    await expect(summary.getByText('Budgeted')).toBeVisible();
    await expect(summary.getByText('For next month')).toBeVisible();
    await expect(page).toMatchThemeScreenshots();
  });

  test('transfer funds to another category', async () => {
    const currentFundsA = await budgetPage.getBalanceForRow(1);
    const currentFundsB = await budgetPage.getBalanceForRow(2);

    await budgetPage.transferAllBalance(1, 2);

    await expect
      .poll(() => budgetPage.getBalanceForRow(2))
      .toEqual(currentFundsA + currentFundsB);
    await expect(page).toMatchThemeScreenshots();
  });

  test('budget table is rendered', async () => {
    await expect(budgetPage.budgetTable).toBeVisible();
    await budgetPage.showSeveralMonths();
    expect(await budgetPage.getTableTotals()).toEqual({
      budgeted: expect.any(Number),
      spent: expect.any(Number),
      balance: expect.any(Number),
    });
  });

  test('clicking on spent amounts opens a transaction page', async () => {
    const accountPage = await budgetPage.clickOnSpentAmountForRow(1);
    expect(page.url()).toContain('/accounts');
    expect(await accountPage.accountName.textContent()).toMatch('All Accounts');
    await page.getByRole('button', { name: 'Back' }).click();
  });

  test('right clicking a category opens context menu', async () => {
    await budgetPage.rightClickCategory(1);
    const menu = page.getByRole('menu');
    await expect(menu).toBeVisible();
    await expect(menu.getByRole('button', { name: 'Rename' })).toBeVisible();
  });

  test('right clicking a category group opens context menu', async () => {
    await budgetPage.rightClickCategoryGroup('Usual Expenses');
    const menu = page.getByRole('menu');
    await expect(menu).toBeVisible();
    await expect(menu.getByRole('button', { name: 'Rename' })).toBeVisible();
  });

  test('the sidebar offers to rename the budget and switch file', async () => {
    await expect(
      page.getByRole('button', { name: 'Switch file' }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Rename budget' }).click();
    await expect(
      page.getByRole('textbox', { name: 'Budget name' }),
    ).toBeVisible();
  });

  test('sets a goal, funds it and undoes the funding', async () => {
    // Cover the demo's overspending and leave money to budget.
    await budgetPage.setBudgetedAmount('Clothing', '90');
    await budgetPage.setBudgetedAmount('Mortgage', '0');
    const row = budgetPage.budgetTable
      .getByTestId('row')
      .filter({ hasText: 'Savings' })
      .first();
    const budgetedBefore = await row.getByTestId('budget').innerText();

    await budgetPage.setMonthlyGoal('Savings', '500');
    await expect(row.getByTestId('goal')).toContainText('Fund');

    await page.getByRole('button', { name: /^Fund goals/ }).click();
    await expect(row.getByTestId('goal')).not.toContainText('Fund');
    await expect(row.getByTestId('budget')).not.toHaveText(budgetedBefore);

    await expect(page.getByText(/^Goals funded with/)).toBeVisible();
    // The newest message comes first and is the only one that takes clicks.
    await page.getByRole('button', { name: 'Undo' }).first().click();
    await expect(row.getByTestId('budget')).toHaveText(budgetedBefore);
    await expect(row.getByTestId('goal')).toContainText('Fund');
  });

  test('funds one category from its row and undoes it', async () => {
    // Cover the demo's overspending and leave money to budget.
    await budgetPage.setBudgetedAmount('Clothing', '90');
    await budgetPage.setBudgetedAmount('Mortgage', '0');
    await budgetPage.setBudgetedAmount('Savings', '100');
    const row = budgetPage.budgetTable
      .getByTestId('row')
      .filter({ hasText: 'Savings' })
      .first();
    await budgetPage.setMonthlyGoal('Savings', '500');

    await row.getByRole('button', { name: 'Fund 400.00' }).click();
    await expect(row.getByTestId('budget')).toHaveText('500.00');
    await expect(row.getByTestId('fund-category')).toHaveCount(0);

    await expect(page.getByText('Savings funded with 400.00.')).toBeVisible();
    // The newest message comes first and is the only one that takes clicks.
    await page.getByRole('button', { name: 'Undo' }).first().click();
    await expect(row.getByTestId('budget')).toHaveText('100.00');
    await expect(row.getByTestId('fund-category')).toBeVisible();
  });

  test('says what an overspent category needs, with or without money', async () => {
    const row = budgetPage.budgetTable
      .getByTestId('row')
      .filter({ hasText: 'Clothing' })
      .first();
    await budgetPage.setBudgetedAmount('Mortgage', '0');
    await budgetPage.setBudgetedAmount('Clothing', '0');
    await budgetPage.setMonthlyGoal('Clothing', '500');
    await expect(row.getByTestId('balance')).toContainText('-');
    await expect(row.getByTestId('fund-category')).toBeVisible();

    await budgetPage.setBudgetedAmount('Savings', '90000');
    await expect(row.getByTestId('fund-category')).toHaveCount(0);
    await expect(row.getByTestId('goal')).toContainText('500.00 to fund');
  });

  test('says when a goal starts and lets it start sooner', async () => {
    const row = budgetPage.budgetTable
      .getByTestId('row')
      .filter({ hasText: 'Savings' })
      .first();
    await budgetPage.setBudgetedAmount('Savings', '100');
    await budgetPage.nextMonthButton.click();
    await expect(row.getByTestId('budget')).not.toHaveText('100.00');
    await row.hover();
    await row.getByTestId('goal').getByRole('button').click();

    const panel = page.getByTestId('goal-panel');
    await panel.getByLabel('I need').fill('500');
    await panel.getByLabel('Repeats').click();
    await page.getByRole('button', { name: 'Every month' }).click();
    await panel.getByRole('button', { name: /^(Only set|Set) goal$/ }).click();
    await page.getByRole('button', { name: 'Previous month' }).click();

    await expect(row.getByTestId('budget')).toHaveText('100.00');
    await expect(row.getByTestId('goal-status')).toHaveText(/^Starts /);
    await row.getByTestId('goal').getByRole('button').click();
    await expect(panel.getByTestId('goal-this-month')).toContainText('0.00');

    await panel.getByRole('button', { name: 'One month earlier' }).click();
    await expect(panel.getByTestId('goal-this-month')).toContainText('500.00');
    await panel.getByRole('button', { name: /^(Only set|Set) goal$/ }).click();
    await expect(row.getByTestId('goal')).toContainText(/400\.00/);
  });

  test('sets a goal that fills a category up to a balance', async () => {
    const row = budgetPage.budgetTable
      .getByTestId('row')
      .filter({ hasText: 'Savings' })
      .first();
    await row.getByTestId('goal').getByRole('button').click();

    const panel = page.getByTestId('goal-panel');
    await panel.getByLabel('Goal', { exact: true }).click();
    await page.getByRole('button', { name: 'Fill up to a balance' }).click();
    await panel.getByLabel('Fill up to').fill('300');
    await panel.getByRole('button', { name: /^(Only set|Set) goal$/ }).click();

    await expect(row.getByTestId('goal')).toContainText('Fill up to 300.00');
  });
});

test.describe('Budget scroll position', () => {
  let page: Page;
  let configurationPage: ConfigurationPage;
  let budgetPage: BudgetPage;

  test.beforeEach(async ({ browser }) => {
    page = await browser.newPage();
    configurationPage = new ConfigurationPage(page);

    await page.goto('/');
    budgetPage = await configurationPage.createTestFile();

    // Add enough categories to make the budget table scrollable.
    const categoryCount = 20;
    await page.evaluate(async count => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const $send = (window as any).$send as (
        type: string,
        args?: unknown,
      ) => Promise<string>;
      const groupId = await $send('category-group-create', {
        name: 'Extra Categories',
      });
      for (let i = 1; i <= count; i++) {
        await $send('category-create', { name: `Category ${i}`, groupId });
      }
      // Invalidate the category query so React re-renders with the new categories.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (window as any).__TANSTACK_QUERY_CLIENT__.invalidateQueries({
        queryKey: ['categories', 'lists'],
      });
    }, categoryCount);
    await page
      .getByText(`Category ${categoryCount}`, { exact: true })
      .waitFor({ state: 'visible' });

    await page.mouse.move(0, 0);
  });

  test.afterEach(async () => {
    await page?.close();
  });

  test('scroll position is restored when navigating back from spent transactions page', async () => {
    await budgetPage.scrollToBottom();
    const scrollTopBeforeViewingSpent = await budgetPage.getScrollTop();
    expect(scrollTopBeforeViewingSpent).toBeGreaterThan(0);

    // Click a spent-amount cell that is already visible at the current scroll position so the scroll does not change
    // before the handler captures it.
    await budgetPage.clickOnSpentAmountForLastVisibleRow();
    expect(page.url()).toContain('/accounts');

    await page.getByRole('button', { name: 'Back' }).click();
    await budgetPage.waitFor();

    const scrollTopAfterReturningFromSpent = await budgetPage.getScrollTop();
    expect(scrollTopAfterReturningFromSpent).toBe(scrollTopBeforeViewingSpent);
  });
});
