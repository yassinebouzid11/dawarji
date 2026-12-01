declare const browser: any;
declare const $: any;

describe('Dawarji mobile logout flow', () => {
  it('navigate to the profile screen', async () => {
    const profileTab = await $('~profile.tab');
    await profileTab.waitForDisplayed({ timeout: 15000 });
    await profileTab.click();

    await browser.pause(2000);
  });

  it('look for the logout button', async () => {
    const logoutButton = await $('~profile.logoutButton');
    await logoutButton.scrollIntoView();
    await logoutButton.waitForDisplayed({ timeout: 15000 });
    await logoutButton.click();
  });
    it('confirm the logout action', async () => {
    const confirmLogoutButton = await $('~profile.confirmLogoutButton');
    await confirmLogoutButton.waitForDisplayed({ timeout: 10000 });
    await confirmLogoutButton.click();

    await browser.pause(2000);
    
  });
});
