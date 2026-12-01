package pages;

import org.openqa.selenium.WebDriver;

/**
 * Users page (dashboard/src/pages/UsersPage.tsx).
 *
 * Add-form fields for a COMPANY_MANAGER creating a user, in DOM order:
 *   text[0]=name, email[0]=email, password[0]=password, then a role <select>
 *   (left at its default). Name, email and a 6+ char password are required.
 *
 * NOTE: A SUPER_ADMIN account would also see a required "company" select — this
 * page object targets the COMPANY_MANAGER / REPARTITEUR case.
 */
public class UsersPage extends BasePage {

    public UsersPage(WebDriver driver) {
        super(driver);
    }

    public void open() {
        navigate("/users");
    }

    public void openAddForm() {
        clickAdd();
    }

    public void enterName(String v)     { type(modalField("input[type='text']", 0), v); }
    public void enterEmail(String v)    { type(modalField("input[type='email']", 0), v); }
    public void enterPassword(String v) { type(modalField("input[type='password']", 0), v); }

    public void submit() {
        submitModal();
    }
}
