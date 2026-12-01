package stepdefinitions;

import base.TestBase;
import com.aventstack.extentreports.Status;
import io.cucumber.java.en.And;
import io.cucumber.java.en.Given;
import io.cucumber.java.en.When;
import pages.DepensesPage;

public class DepensesSteps {

    private final DepensesPage depensesPage = new DepensesPage(TestBase.getDriver());

    @Given("the user is on the expenses page")
    public void the_user_is_on_the_expenses_page() {
        depensesPage.open();
        Hooks._scenario.log(Status.PASS, "Opened the expenses page");
    }

    @When("the user opens the add-expense form")
    public void the_user_opens_the_add_expense_form() {
        depensesPage.openAddForm();
        Hooks._scenario.log(Status.PASS, "Opened the add-expense form");
    }

    @And("the user enters the expense description {string}")
    public void the_user_enters_the_expense_description(String description) {
        depensesPage.enterDescription(description);
        Hooks._scenario.log(Status.PASS, "Entered expense description: " + description);
    }

    @And("the user enters the expense location {string}")
    public void the_user_enters_the_expense_location(String location) {
        depensesPage.enterLocation(location);
        Hooks._scenario.log(Status.PASS, "Entered expense location: " + location);
    }

    @And("the user enters the expense amount {string}")
    public void the_user_enters_the_expense_amount(String amount) {
        depensesPage.enterAmount(amount);
        Hooks._scenario.log(Status.PASS, "Entered expense amount: " + amount);
    }

    @And("the user submits the expense form")
    public void the_user_submits_the_expense_form() {
        depensesPage.submit();
        Hooks._scenario.log(Status.PASS, "Submitted the expense form");
    }
}
