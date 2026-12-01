package pages;

import org.openqa.selenium.WebDriver;

/**
 * Clients page (dashboard/src/pages/ClientsPage.tsx).
 * Add-form fields, in DOM order inside the modal:
 *   text[0]=name, email[0]=email, tel[0]=phone, text[1]=address.
 * Only the name is required (see the page's validate()).
 */
public class ClientsPage extends BasePage {

    public ClientsPage(WebDriver driver) {
        super(driver);
    }

    public void open() {
        navigate("/clients");
    }

    public void openAddForm() {
        clickAdd();
    }

    public void enterName(String v)    { type(modalField("input[type='text']", 0), v); }
    public void enterEmail(String v)   { type(modalField("input[type='email']", 0), v); }
    public void enterPhone(String v)   { type(modalField("input[type='tel']", 0), v); }
    public void enterAddress(String v) { type(modalField("input[type='text']", 1), v); }

    public void submit() {
        submitModal();
    }
}
