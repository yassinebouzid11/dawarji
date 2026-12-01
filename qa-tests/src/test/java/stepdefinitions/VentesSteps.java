package stepdefinitions;

import base.TestBase;
import com.aventstack.extentreports.Status;
import io.cucumber.java.en.And;
import io.cucumber.java.en.Given;
import io.cucumber.java.en.When;
import pages.VentesPage;

public class VentesSteps {

    private final VentesPage ventesPage = new VentesPage(TestBase.getDriver());

    @Given("the user is on the sales page")
    public void the_user_is_on_the_sales_page() {
        ventesPage.open();
        Hooks._scenario.log(Status.PASS, "Opened the sales page");
    }

    @When("the user opens the add-sale form")
    public void the_user_opens_the_add_sale_form() {
        ventesPage.openAddForm();
        Hooks._scenario.log(Status.PASS, "Opened the add-sale form");
    }

    @And("the user enters the sale client name {string}")
    public void the_user_enters_the_sale_client_name(String name) {
        ventesPage.enterClientName(name);
        Hooks._scenario.log(Status.PASS, "Entered sale client name: " + name);
    }

    @And("the user submits the sale form")
    public void the_user_submits_the_sale_form() {
        ventesPage.submit();
        Hooks._scenario.log(Status.PASS, "Submitted the sale form");
    }
}
