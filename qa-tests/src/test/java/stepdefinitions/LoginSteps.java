package stepdefinitions;

import base.TestBase;
import com.aventstack.extentreports.Status;
import io.cucumber.java.en.And;
import io.cucumber.java.en.Given;
import io.cucumber.java.en.Then;
import io.cucumber.java.en.When;
import org.junit.jupiter.api.Assertions;
import pages.LoginPage;

public class LoginSteps {

    private final LoginPage loginPage = new LoginPage(TestBase.getDriver());

    @Given("the user is on the login page")
    public void the_user_is_on_the_login_page() {
        try {
            loginPage.open();
            Hooks._scenario.log(Status.PASS, "Navigated to the login page");
        } catch (Exception e) {
            Hooks._scenario.log(Status.FAIL, "Could not open the login page: " + e.getMessage());
            throw e;
        }
    }

    @When("the user enters the email {string}")
    public void the_user_enters_the_email(String email) {
        try {
            loginPage.enterEmail(email);
            Hooks._scenario.log(Status.PASS, "Entered email: " + email);
        } catch (Exception e) {
            Hooks._scenario.log(Status.FAIL, "Could not enter email: " + e.getMessage());
            throw e;
        }
    }

    @When("the user enters the password {string}")
    public void the_user_enters_the_password(String password) {
        try {
            loginPage.enterPassword(password);
            Hooks._scenario.log(Status.PASS, "Entered password");
        } catch (Exception e) {
            Hooks._scenario.log(Status.FAIL, "Could not enter password: " + e.getMessage());
            throw e;
        }
    }

    @And("the user clicks the sign-in button")
    public void the_user_clicks_the_sign_in_button() {
        try {
            loginPage.submit();
            Hooks._scenario.log(Status.PASS, "Clicked the sign-in button");
        } catch (Exception e) {
            Hooks._scenario.log(Status.FAIL, "Could not click sign-in: " + e.getMessage());
            throw e;
        }
    }

    @Then("the user should be redirected to the dashboard")
    public void the_user_should_be_redirected_to_the_dashboard() {
        try {
            Assertions.assertTrue(loginPage.isRedirectedToDashboard(),
                    "Expected the URL to contain /dashboard after a successful login");
            Hooks._scenario.log(Status.PASS, "User was redirected to the dashboard");
        } catch (Throwable t) {
            Hooks._scenario.log(Status.FAIL, "User was NOT redirected: " + t.getMessage());
            throw t;
        }
    }

    @Then("the user should see a login error message")
    public void the_user_should_see_a_login_error_message() {
        try {
            String msg = loginPage.getErrorMessage();
            Assertions.assertFalse(msg.isBlank(), "Expected a visible error banner");
            Hooks._scenario.log(Status.PASS, "Login error shown: " + msg);
        } catch (Throwable t) {
            Hooks._scenario.log(Status.FAIL, "No login error message shown: " + t.getMessage());
            throw t;
        }
    }

    @Then("the user should see a field validation error")
    public void the_user_should_see_a_field_validation_error() {
        try {
            String msg = loginPage.getFieldErrorMessage();
            Assertions.assertFalse(msg.isBlank(), "Expected an inline field-validation error");
            Hooks._scenario.log(Status.PASS, "Field validation error shown: " + msg);
        } catch (Throwable t) {
            Hooks._scenario.log(Status.FAIL, "No field validation error shown: " + t.getMessage());
            throw t;
        }
    }
}
