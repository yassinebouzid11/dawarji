package pages;

import org.openqa.selenium.WebDriver;

/**
 * Products page (dashboard/src/pages/ProduitsPage.tsx).
 * Add-form fields, in DOM order inside the modal:
 *   text[0]=name, number[0]=quantity, number[1]=unitPrice, textarea[0]=description.
 */
public class ProduitsPage extends BasePage {

    public ProduitsPage(WebDriver driver) {
        super(driver);
    }

    public void open() {
        navigate("/produits");
    }

    public void openAddForm() {
        clickAdd();
    }

    public void enterName(String v)        { type(modalField("input[type='text']", 0), v); }
    public void enterQuantity(String v)    { type(modalField("input[type='number']", 0), v); }
    public void enterUnitPrice(String v)   { type(modalField("input[type='number']", 1), v); }
    public void enterDescription(String v) { type(modalField("textarea", 0), v); }

    public void submit() {
        submitModal();
    }
}
