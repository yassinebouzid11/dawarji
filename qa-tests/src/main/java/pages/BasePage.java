package pages;

import config.Config;
import org.openqa.selenium.By;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.WebElement;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.openqa.selenium.support.ui.WebDriverWait;

import java.time.Duration;
import java.util.List;

/**
 * Shared plumbing for the dashboard pages.
 *
 * The React forms have NO id/name attributes, so fields are located
 * structurally inside the shared Modal (components/Modal.tsx). This is
 * language-independent (unlike placeholders/labels, which are translated).
 *
 * Verified against the app:
 *   - The Modal is the ONLY `fixed z-50` element (Toast=z-9999, drawer=z-40).
 *   - Every page's "add" button uses the same plus-icon markup.
 *   - Success feedback is a green Toast (bg-emerald-50); field errors are
 *     <p role="alert"> (components/FieldError.tsx).
 */
public abstract class BasePage {

    protected final WebDriver driver;
    protected final WebDriverWait wait;

    protected static final By MODAL        = By.cssSelector("div.fixed.z-50");
    protected static final By MODAL_SUBMIT = By.cssSelector("div.fixed.z-50 button[type='submit']");

    // Header "+" add button, matched by the plus icon so it ignores the
    // translated label. Identical markup on clients/produits/depenses/users.
    // NOTE: the icon lines are SVG elements (SVG namespace), so we must match
    // them with local-name() — a plain //line name test never matches SVG.
    protected static final By ADD_BUTTON = By.xpath(
            "//button[.//*[local-name()='line' and @x1='12' and @y1='5' "
                    + "and @x2='12' and @y2='19']]");

    protected static final By SUCCESS_TOAST = By.cssSelector("div.bg-emerald-50");
    protected static final By FIELD_ERROR   = By.cssSelector("p[role='alert']");

    // The dashed "add product line" button INSIDE the modal (same plus icon as
    // the header add button, but scoped to the modal so it's unambiguous).
    protected static final By MODAL_ADD_LINE = By.xpath(
            "//div[contains(@class,'z-50')]//button[.//*[local-name()='line' "
                    + "and @x1='12' and @y1='5' and @x2='12' and @y2='19']]");

    // Options of an open SearchDropdown / ClientPicker (a z-20 panel of buttons).
    // Only one dropdown is open at a time, so "first visible" is unambiguous.
    protected static final By DROPDOWN_OPTION =
            By.cssSelector("div.fixed.z-50 div.z-20 button[type='button']");

    protected BasePage(WebDriver driver) {
        if (driver == null) throw new IllegalArgumentException("Driver cannot be null");
        this.driver = driver;
        this.wait = new WebDriverWait(driver, Duration.ofSeconds(10));
    }

    protected void navigate(String path) {
        driver.get(Config.baseUrl() + path);
    }

    /** Clicks the header "+" button and waits for the modal to open. */
    protected void clickAdd() {
        wait.until(ExpectedConditions.elementToBeClickable(ADD_BUTTON)).click();
        wait.until(ExpectedConditions.visibilityOfElementLocated(MODAL));
    }

    /** The Nth (0-based) element matching cssType inside the open modal. */
    protected WebElement modalField(String cssType, int index) {
        By by = By.cssSelector("div.fixed.z-50 " + cssType);
        wait.until(ExpectedConditions.visibilityOfElementLocated(by));
        List<WebElement> els = driver.findElements(by);
        if (index >= els.size()) {
            throw new IllegalStateException(
                    "Expected at least " + (index + 1) + " '" + cssType + "' in the modal, found " + els.size());
        }
        return els.get(index);
    }

    protected void type(WebElement el, String text) {
        el.clear();
        el.sendKeys(text);
    }

    protected void submitModal() {
        wait.until(ExpectedConditions.elementToBeClickable(MODAL_SUBMIT)).click();
    }

    /** Clicks the dashed "add product line" button inside the open modal. */
    protected void clickModalAddLine() {
        wait.until(ExpectedConditions.elementToBeClickable(MODAL_ADD_LINE)).click();
    }

    /**
     * Opens a SearchDropdown (by clicking its input) and picks the first option.
     * Works for the client / transporteur / product pickers, which all load
     * their options up-front, so focusing the input reveals the full list.
     */
    protected void selectFirstOption(WebElement dropdownInput) {
        dropdownInput.click();
        wait.until(ExpectedConditions.visibilityOfElementLocated(DROPDOWN_OPTION));
        List<WebElement> options = driver.findElements(DROPDOWN_OPTION);
        if (options.isEmpty()) {
            throw new IllegalStateException(
                    "The dropdown has no options — the underlying data set is empty "
                            + "(need at least one client / transporteur / product in the DB).");
        }
        options.get(0).click();
    }

    // ── Shared product-line operations (identical DOM for orders and sales) ──
    // The product picker is always the 3rd text input in the modal, and the
    // quantity is the only number input.

    public void addProductLine() {
        clickModalAddLine();
    }

    public void selectFirstProduct() {
        selectFirstOption(modalField("input[type='text']", 2));
    }

    public void setLineQuantity(String quantity) {
        type(modalField("input[type='number']", 0), quantity);
    }

    /** Waits for the green success toast and returns its text. */
    public String waitForSuccessToast() {
        return wait.until(ExpectedConditions.visibilityOfElementLocated(SUCCESS_TOAST)).getText();
    }

    public boolean isSuccessToastShown() {
        try {
            return wait.until(ExpectedConditions.visibilityOfElementLocated(SUCCESS_TOAST)).isDisplayed();
        } catch (Exception e) {
            return false;
        }
    }

    /** Text of the first inline field-validation error, or "" if none. */
    public String getFieldError() {
        try {
            return wait.until(ExpectedConditions.visibilityOfElementLocated(FIELD_ERROR)).getText();
        } catch (Exception e) {
            return "";
        }
    }
}
