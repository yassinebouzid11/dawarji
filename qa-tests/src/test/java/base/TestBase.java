package base;

import config.Config;
import io.github.bonigarcia.wdm.WebDriverManager;
import org.apache.commons.io.FileUtils;
import org.openqa.selenium.OutputType;
import org.openqa.selenium.TakesScreenshot;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.chrome.ChromeDriver;
import org.openqa.selenium.chrome.ChromeOptions;

import java.io.File;
import java.text.SimpleDateFormat;
import java.util.Date;

/**
 * Owns the single WebDriver instance shared across a scenario.
 * setUp()/tearDown() are driven by the Cucumber Hooks (@Before/@After).
 */
public class TestBase {

    private static WebDriver driver;

    public static void setUp() {
        if (driver == null) {
            WebDriverManager.chromedriver().setup();

            ChromeOptions options = new ChromeOptions();
            if (Config.headless()) {
                options.addArguments("--headless=new", "--window-size=1920,1080");
            }
            options.addArguments("--remote-allow-origins=*");

            driver = new ChromeDriver(options);
            driver.manage().window().maximize();
            // No implicit wait on purpose: the Page Objects use explicit
            // WebDriverWait, and mixing the two can cause additive delays.
        }
    }

    public static void tearDown() {
        if (driver != null) {
            driver.quit();
            driver = null;
        }
    }

    public static WebDriver getDriver() {
        return driver;
    }

    /** Saves a PNG under target/screenshots/ and returns its absolute path (or ""). */
    public static String captureScreenshot(String scenarioName) {
        try {
            File src = ((TakesScreenshot) driver).getScreenshotAs(OutputType.FILE);
            String timestamp = new SimpleDateFormat("yyyyMMdd-HHmmss").format(new Date());
            String safeName = scenarioName.replaceAll("[^a-zA-Z0-9-_]", "_");
            File dest = new File("target/screenshots/" + safeName + "_" + timestamp + ".png");
            FileUtils.copyFile(src, dest);
            return dest.getAbsolutePath();
        } catch (Exception e) {
            System.out.println("Error capturing screenshot: " + e.getMessage());
            return "";
        }
    }
}
