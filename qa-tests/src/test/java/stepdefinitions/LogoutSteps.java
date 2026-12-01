package stepdefinitions;

import base.TestBase;
import com.aventstack.extentreports.Status;
import io.cucumber.java.en.Then;
import io.cucumber.java.en.When;
import org.junit.jupiter.api.Assertions;
import pages.SidebarPage;

public class LogoutSteps {

    private final SidebarPage sidebar = new SidebarPage(TestBase.getDriver());

    @When("the user clicks the logout button")
    public void the_user_clicks_the_logout_button() {
        try {
            sidebar.clickLogout();
            Hooks._scenario.log(Status.PASS, "Clicked the logout button");
        } catch (Exception e) {
            Hooks._scenario.log(Status.FAIL, "Could not click logout: " + e.getMessage());
            throw e;
        }
    }

    @Then("the user should be redirected to the login page")
    public void the_user_should_be_redirected_to_the_login_page() {
        try {
            Assertions.assertTrue(sidebar.isRedirectedToLogin(),
                    "Expected the URL to contain /login after logout");
            Hooks._scenario.log(Status.PASS, "User was redirected to the login page");
        } catch (Throwable t) {
            Hooks._scenario.log(Status.FAIL, "User was NOT redirected to login: " + t.getMessage());
            throw t;
        }
    }
}
