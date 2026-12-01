package pages;

import org.openqa.selenium.WebDriver;

/**
 * Expenses page (dashboard/src/pages/DepensesPage.tsx).
 * Add-form fields, in DOM order inside the modal:
 *   textarea[0]=description, text[0]=location, number[0]=amount.
 * Description and a positive amount are required (see the page's validate()).
 */
public class DepensesPage extends BasePage {

    public DepensesPage(WebDriver driver) {
        super(driver);
    }

    public void open() {
        navigate("/depenses");
    }

    public void openAddForm() {
        clickAdd();
    }

    public void enterDescription(String v) { type(modalField("textarea", 0), v); }
    public void enterLocation(String v)    { type(modalField("input[type='text']", 0), v); }
    public void enterAmount(String v)      { type(modalField("input[type='number']", 0), v); }

    public void submit() {
        submitModal();
    }
}
