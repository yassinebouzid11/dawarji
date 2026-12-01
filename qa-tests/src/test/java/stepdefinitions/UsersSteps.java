package stepdefinitions;

import base.TestBase;
import com.aventstack.extentreports.Status;
import io.cucumber.java.en.And;
import io.cucumber.java.en.Given;
import io.cucumber.java.en.When;
import pages.UsersPage;

public class UsersSteps {

    private final UsersPage usersPage = new UsersPage(TestBase.getDriver());

    @Given("the user is on the users page")
    public void the_user_is_on_the_users_page() {
        usersPage.open();
        Hooks._scenario.log(Status.PASS, "Opened the users page");
    }

    @When("the user opens the add-user form")
    public void the_user_opens_the_add_user_form() {
        usersPage.openAddForm();
        Hooks._scenario.log(Status.PASS, "Opened the add-user form");
    }

    @And("the user enters the user name {string}")
    public void the_user_enters_the_user_name(String name) {
        usersPage.enterName(name);
        Hooks._scenario.log(Status.PASS, "Entered user name: " + name);
    }

    @And("the user enters the user email {string}")
    public void the_user_enters_the_user_email(String email) {
        usersPage.enterEmail(email);
        Hooks._scenario.log(Status.PASS, "Entered user email: " + email);
    }

    @And("the user enters the user password {string}")
    public void the_user_enters_the_user_password(String password) {
        usersPage.enterPassword(password);
        Hooks._scenario.log(Status.PASS, "Entered user password");
    }

    @And("the user submits the user form")
    public void the_user_submits_the_user_form() {
        usersPage.submit();
        Hooks._scenario.log(Status.PASS, "Submitted the user form");
    }
}
