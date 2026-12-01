package pages;

import org.openqa.selenium.WebDriver;

/**
 * Concrete BasePage used by shared steps (success toast / field error)
 * that aren't tied to any specific screen.
 */
public class CommonPage extends BasePage {
    public CommonPage(WebDriver driver) {
        super(driver);
    }
}
