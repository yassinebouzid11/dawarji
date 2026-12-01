package runners;

import io.cucumber.junit.Cucumber;
import io.cucumber.junit.CucumberOptions;
import org.junit.runner.RunWith;

/**
 * Entry point for `mvn test`. Surefire picks up *Runner classes.
 * - features: the .feature files
 * - glue:     packages containing step definitions + hooks
 * - tags:     empty = run everything. Narrow with e.g. "@Login" or "@ValidCredentials".
 */
@RunWith(Cucumber.class)
@CucumberOptions(
        features = "src/test/resources/features",
        glue = {"stepdefinitions"},
        tags = "not @skip",
        plugin = {
                "pretty",
                "html:target/cucumber-report.html",
                "json:target/cucumber-report.json"
        },
        monochrome = true
)
public class TestRunner {
}
