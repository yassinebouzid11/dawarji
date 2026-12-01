package pages;

import org.openqa.selenium.WebDriver;

/**
 * Sales page (dashboard/src/pages/VentesPage.tsx).
 *
 * Add-form (full create) fields, in DOM order inside the modal:
 *   text[0]=client name (ClientPicker), text[1]=client address,
 *   then a product line (text[2]=product SearchDropdown, number[0]=quantity).
 *
 * The client name is a free-text ClientPicker: typing a name that isn't picked
 * from the suggestions is treated as a walk-in / new client on submit, so no
 * existing client is required. A client name + at least one product line are
 * required; at least one product must exist in the DB.
 *
 * addProductLine() / selectFirstProduct() / setLineQuantity() are inherited
 * from BasePage (shared with orders).
 */
public class VentesPage extends BasePage {

    public VentesPage(WebDriver driver) {
        super(driver);
    }

    public void open() {
        navigate("/ventes");
    }

    public void openAddForm() {
        clickAdd();
    }

    public void enterClientName(String v) {
        type(modalField("input[type='text']", 0), v);
    }

    public void submit() {
        submitModal();
    }
}
