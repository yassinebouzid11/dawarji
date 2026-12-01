declare const $: any;
declare const expect: any;
declare const browser: any;

describe('Dawarji mobile login flow', () => {
  it('login with valid credentials', async () => {
    const emailInput = await $('~login.emailInput');
    const passwordInput = await $('~login.passwordInput');
    const signInButton = await $('~login.submitButton');

    await emailInput.waitForDisplayed({ timeout: 10000 });
    await emailInput.setValue('tawfik@gmail.com');
    await passwordInput.setValue('tawfik');
    await signInButton.click();
  });

  it('display the commande screen after successful login', async () => {
    await browser.pause(3000);
    await expect($('android=new UiSelector().textContains("Commande")')).toBeDisplayed();
  });
});
