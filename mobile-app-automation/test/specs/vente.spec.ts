declare const browser: any;
declare const $: any;

describe('Dawarji mobile sales flow', () => {
  it('navigate to the sales screen ', async () => {
    const salesTab = await $('~sales.tab');
    await salesTab.waitForDisplayed({ timeout: 15000 });
    await salesTab.click();

    await browser.pause(2000);
  });

  it('navigate to the creation sale screen', async () => {
    const addVenteButton = await $('~ventes.addButton');
    await addVenteButton.scrollIntoView();
    await addVenteButton.waitForDisplayed({ timeout: 15000 });
    await addVenteButton.click();
  });
    it('create a new sale', async () => {
    const clientInput = await $('~createVente.clientNameInput');
    await clientInput.waitForDisplayed({ timeout: 10000 });
    await clientInput.setValue('client testAPP');

    const productInput = await $('~createVente.productSearchInput');
    await productInput.waitForDisplayed({ timeout: 10000 });
    await productInput.setValue('testAPPproduct');

    const qtyInput = await $('~createVente.addQtyButton');
    await qtyInput.waitForDisplayed({ timeout: 10000 });
    await qtyInput.click();
    await qtyInput.click();
    await qtyInput.click();

    const submitButton = await $('~createVente.createSaleButton');
    await submitButton.waitForDisplayed({ timeout: 10000 });
    await submitButton.click();

    await browser.pause(2000);
  });
});
