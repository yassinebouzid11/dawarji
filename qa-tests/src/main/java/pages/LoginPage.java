package pages;

import config.Config;
import org.openqa.selenium.By;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.WebElement;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.openqa.selenium.support.ui.WebDriverWait;

import java.time.Duration;

/**
 * Page Object for the Dawarji dashboard login screen (dashboard/src/pages/Login.tsx).
 *
 * The React inputs have NO id attributes, so locators rely on stable attributes:
 *   - email input  -> type="email"
 *   - password     -> autocomplete="current-password" (the type flips password/text
 *                     when the eye toggle is clicked, so we can't match on type)
 *   - submit       -> button[type="submit"]
 *   - server error -> the red banner div (Tailwind bg-red-50)
 * On success the app navigates to /dashboard.
 */
public class LoginPage {

    private final WebDriver driver;
    private final WebDriverWait wait;

    private final By emailInput    = By.cssSelector("input[type='email']");
    private final By passwordInput = By.cssSelector("input[autocomplete='current-password']");
    private final By submitButton  = By.cssSelector("button[type='submit']");
    private final By errorBanner    = By.cssSelector("div.bg-red-50");
    private final By fieldError     = By.cssSelector("p[role='alert']");

    public LoginPage(WebDriver driver) {
        if (driver == null) throw new IllegalArgumentException("Driver cannot be null");
        this.driver = driver;
        this.wait = new WebDriverWait(driver, Duration.ofSeconds(10));
    }

    public void open() {
        driver.get(Config.baseUrl() + "/login");
    }

    public void enterEmail(String email) {
        WebElement el = wait.until(ExpectedConditions.visibilityOfElementLocated(emailInput));
        el.clear();
        el.sendKeys(email);
    }

    public void enterPassword(String password) {
        WebElement el = wait.until(ExpectedConditions.visibilityOfElementLocated(passwordInput));
        el.clear();
        el.sendKeys(password);
    }

    public void submit() {
        wait.until(ExpectedConditions.elementToBeClickable(submitButton)).click();
    }

    /** Full happy-path login used by the shared "the user is logged in" step. */
    public void login(String email, String password) {
        open();
        enterEmail(email);
        enterPassword(password);
        submit();
        isRedirectedToDashboard();
    }

    /** True once the app has left /login and reached the dashboard. */
    public boolean isRedirectedToDashboard() {
        return wait.until(ExpectedConditions.urlContains("/dashboard"));
    }

    /** Text of the red server-error banner (e.g. invalid credentials). */
    public String getErrorMessage() {
        return wait.until(ExpectedConditions.visibilityOfElementLocated(errorBanner)).getText();
    }

    /** Text of an inline field-validation message (empty email / password). */
    public String getFieldErrorMessage() {
        return wait.until(ExpectedConditions.visibilityOfElementLocated(fieldError)).getText();
    }
}
