declare const browser: any;
declare const $: any;

describe('Dawarji mobile commande flow', () => {
  it('navigate to the commande detail screen', async () => {
    const firstCommand = await $('~commandes.listItem');
    await firstCommand.waitForDisplayed({ timeout: 15000 });
    await firstCommand.click();
  });

  it('start the delivery process', async () => {
    const startDeliveryButton = await $('~commandeDetail.startDeliveryButton');
    await startDeliveryButton.scrollIntoView();
    await startDeliveryButton.waitForDisplayed({ timeout: 15000 });
    await startDeliveryButton.click();

    const markDeliveredButton = await $('~commandeDetail.markDeliveredButton');
    await markDeliveredButton.waitForDisplayed({ timeout: 15000 });
    await markDeliveredButton.click();
  });

  it('confirm payment mode', async () => {
    const cashOption = await $('~commandeDetail.cashOption');
    await cashOption.waitForDisplayed({ timeout: 10000 });
    await cashOption.click();

    const confirmDeliveryButton = await $('~commandeDetail.confirmDeliveryButton');
    await confirmDeliveryButton.waitForDisplayed({ timeout: 10000 });
    await confirmDeliveryButton.click();

    await browser.pause(3000);
  });
});