package stepdefinitions;

import base.TestBase;
import com.aventstack.extentreports.ExtentReports;
import com.aventstack.extentreports.ExtentTest;
import com.aventstack.extentreports.MediaEntityBuilder;
import io.cucumber.java.After;
import io.cucumber.java.Before;
import io.cucumber.java.Scenario;
import report.ExtentManager;

/**
 * Runs before/after every scenario:
 *  - @Before: start the browser + create a report node for the scenario
 *  - @After : screenshot on failure, mark pass/fail, flush report, close browser
 *
 * NOTE: this class lives in the glue package (stepdefinitions) so Cucumber
 * discovers the hooks automatically.
 */
public class Hooks {

    private final ExtentReports extentReport = ExtentManager.getInstance();

    /** Shared with step definitions so each step can log into the report. */
    public static ExtentTest _scenario;

    @Before
    public void beforeScenario(Scenario scenario) {
        TestBase.setUp();
        _scenario = extentReport.createTest(scenario.getName());
    }

    @After
    public void afterScenario(Scenario scenario) {
        try {
            if (scenario.isFailed()) {
                String shot = TestBase.captureScreenshot(scenario.getName());
                if (!shot.isEmpty()) {
                    _scenario.fail("Scenario Failed",
                            MediaEntityBuilder.createScreenCaptureFromPath(shot).build());
                } else {
                    _scenario.fail("Scenario Failed: screenshot not captured");
                }
            } else {
                _scenario.pass("Scenario Passed");
            }
        } catch (Exception e) {
            _scenario.fail("Error in afterScenario: " + e.getMessage());
        } finally {
            extentReport.flush();
            TestBase.tearDown();
        }
    }
}
