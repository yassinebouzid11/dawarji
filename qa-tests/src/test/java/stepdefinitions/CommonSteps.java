package stepdefinitions;

import base.TestBase;
import com.aventstack.extentreports.Status;
import config.Config;
import io.cucumber.java.en.And;
import io.cucumber.java.en.Given;
import io.cucumber.java.en.Then;
import org.junit.jupiter.api.Assertions;
import pages.CommonPage;
import pages.LoginPage;

/**
 * Steps shared across features:
 *  - "the user is logged in" (Background for the CRUD features) logs in with the
 *    credentials from config.properties — this is what those valid.* keys are for.
 *  - the generic success / validation assertions read the global Toast and
 *    FieldError, so every feature can reuse them.
 */
public class CommonSteps {

    @Given("the user is logged in")
    public void the_user_is_logged_in() {
        try {
            LoginPage loginPage = new LoginPage(TestBase.getDriver());
            loginPage.login(Config.validEmail(), Config.validPassword());
            Assertions.assertTrue(loginPage.isRedirectedToDashboard(),
                    "Login with config credentials did not reach the dashboard");
            Hooks._scenario.log(Status.PASS, "Logged in as " + Config.validEmail());
        } catch (Throwable t) {
            Hooks._scenario.log(Status.FAIL, "Login (Background) failed: " + t.getMessage());
            throw t;
        }
    }

    @Then("a success message should be shown")
    public void a_success_message_should_be_shown() {
        try {
            CommonPage page = new CommonPage(TestBase.getDriver());
            String msg = page.waitForSuccessToast();
            Assertions.assertFalse(msg.isBlank(), "Expected a green success toast");
            Hooks._scenario.log(Status.PASS, "Success message shown: " + msg);
        } catch (Throwable t) {
            Hooks._scenario.log(Status.FAIL, "No success message shown: " + t.getMessage());
            throw t;
        }
    }

    @Then("a field validation error should be shown")
    public void a_field_validation_error_should_be_shown() {
        try {
            CommonPage page = new CommonPage(TestBase.getDriver());
            String msg = page.getFieldError();
            Assertions.assertFalse(msg.isBlank(), "Expected an inline field-validation error");
            Hooks._scenario.log(Status.PASS, "Validation error shown: " + msg);
        } catch (Throwable t) {
            Hooks._scenario.log(Status.FAIL, "No validation error shown: " + t.getMessage());
            throw t;
        }
    }

    // ── Shared product-line steps (identical DOM for orders and sales) ──

    @And("the user adds a product line")
    public void the_user_adds_a_product_line() {
        new CommonPage(TestBase.getDriver()).addProductLine();
        Hooks._scenario.log(Status.PASS, "Added a product line");
    }

    @And("the user selects the first product")
    public void the_user_selects_the_first_product() {
        new CommonPage(TestBase.getDriver()).selectFirstProduct();
        Hooks._scenario.log(Status.PASS, "Selected the first product");
    }

    @And("the user sets the quantity to {string}")
    public void the_user_sets_the_quantity_to(String quantity) {
        new CommonPage(TestBase.getDriver()).setLineQuantity(quantity);
        Hooks._scenario.log(Status.PASS, "Set the quantity to " + quantity);
    }
}
