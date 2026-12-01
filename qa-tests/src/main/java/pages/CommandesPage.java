package pages;

import org.openqa.selenium.WebDriver;

/**
 * Orders page (dashboard/src/pages/CommandesPage.tsx).
 *
 * Add-form (full create) needs, in DOM order inside the modal:
 *   text[0]=client SearchDropdown, text[1]=transporteur SearchDropdown,
 *   then a product line (text[2]=product SearchDropdown, number[0]=quantity).
 * Client + transporteur + at least one product line are required.
 *
 * Requires existing data: at least one client, one TRANSPORTEUR user, and one
 * product must exist in the DB for the happy path to complete.
 *
 * addProductLine() / selectFirstProduct() / setLineQuantity() are inherited
 * from BasePage (shared with sales).
 */
public class CommandesPage extends BasePage {

    public CommandesPage(WebDriver driver) {
        super(driver);
    }

    public void open() {
        navigate("/commandes");
    }

    public void openAddForm() {
        clickAdd();
    }

    public void selectFirstClient() {
        selectFirstOption(modalField("input[type='text']", 0));
    }

    public void selectFirstTransporteur() {
        selectFirstOption(modalField("input[type='text']", 1));
    }

    public void submit() {
        submitModal();
    }
}
