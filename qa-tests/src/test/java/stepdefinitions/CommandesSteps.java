package stepdefinitions;

import base.TestBase;
import com.aventstack.extentreports.Status;
import io.cucumber.java.en.And;
import io.cucumber.java.en.Given;
import io.cucumber.java.en.When;
import pages.CommandesPage;

public class CommandesSteps {

    private final CommandesPage commandesPage = new CommandesPage(TestBase.getDriver());

    @Given("the user is on the orders page")
    public void the_user_is_on_the_orders_page() {
        commandesPage.open();
        Hooks._scenario.log(Status.PASS, "Opened the orders page");
    }

    @When("the user opens the add-order form")
    public void the_user_opens_the_add_order_form() {
        commandesPage.openAddForm();
        Hooks._scenario.log(Status.PASS, "Opened the add-order form");
    }

    @And("the user selects the first client")
    public void the_user_selects_the_first_client() {
        commandesPage.selectFirstClient();
        Hooks._scenario.log(Status.PASS, "Selected the first client");
    }

    @And("the user selects the first transporteur")
    public void the_user_selects_the_first_transporteur() {
        commandesPage.selectFirstTransporteur();
        Hooks._scenario.log(Status.PASS, "Selected the first transporteur");
    }

    @And("the user submits the order form")
    public void the_user_submits_the_order_form() {
        commandesPage.submit();
        Hooks._scenario.log(Status.PASS, "Submitted the order form");
    }
}
