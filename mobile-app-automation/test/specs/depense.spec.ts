declare const browser: any;
declare const $: any;

describe('Dawarji mobile expenses flow', () => {
  it('navigate to the expenses screen', async () => {
    const expensesTab = await $('~expenses.tab');
    await expensesTab.waitForDisplayed({ timeout: 15000 });
    await expensesTab.click();

    await browser.pause(2000);
  });

  it('navigate to the expense creation screen', async () => {
    const addExpenseButton = await $('~expenses.addButton');
    await addExpenseButton.scrollIntoView();
    await addExpenseButton.waitForDisplayed({ timeout: 15000 });
    await addExpenseButton.click();
  });

  it('create a new expense', async () => {
    const amountInput = await $('~createExpense.amountInput');
    await amountInput.waitForDisplayed({ timeout: 10000 });
    await amountInput.setValue('57');

    const descriptionInput = await $('~createExpense.descriptionInput');
    await descriptionInput.waitForDisplayed({ timeout: 10000 });
    await descriptionInput.setValue('description test');


    const submitButton = await $('~createExpense.saveButton');
    await submitButton.waitForDisplayed({ timeout: 10000 });
    await submitButton.click();

    await browser.pause(2000);
  });
});
