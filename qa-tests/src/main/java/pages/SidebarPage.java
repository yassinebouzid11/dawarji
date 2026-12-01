package pages;

import org.openqa.selenium.By;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.support.ui.ExpectedConditions;

/**
 * The left navigation sidebar (dashboard/src/components/Sidebar.tsx).
 * Used here for logout. The logout button is matched by its icon path so it
 * ignores the translated label; scoped to the desktop sidebar (md:flex),
 * which is the visible one on a maximized window.
 */
public class SidebarPage extends BasePage {

    // The logout icon is an SVG <path>, which lives in the SVG namespace, so it
    // must be matched with local-name() — a plain //path name test never matches.
    private static final By LOGOUT_BUTTON = By.xpath(
            "//aside[contains(@class,'md:flex')]//button[.//*[local-name()='path' and @d="
                    + "'M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4 M16 17l5-5-5-5 M21 12H9']]");

    public SidebarPage(WebDriver driver) {
        super(driver);
    }

    public void clickLogout() {
        wait.until(ExpectedConditions.elementToBeClickable(LOGOUT_BUTTON)).click();
    }

    /** True once auth is cleared and the app returns to the login screen. */
    public boolean isRedirectedToLogin() {
        return wait.until(ExpectedConditions.urlContains("/login"));
    }
}
