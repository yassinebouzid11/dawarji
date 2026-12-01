package stepdefinitions;

import base.TestBase;
import com.aventstack.extentreports.Status;
import io.cucumber.java.en.And;
import io.cucumber.java.en.Given;
import io.cucumber.java.en.When;
import pages.ProduitsPage;

public class ProduitsSteps {

    private final ProduitsPage produitsPage = new ProduitsPage(TestBase.getDriver());

    @Given("the user is on the products page")
    public void the_user_is_on_the_products_page() {
        produitsPage.open();
        Hooks._scenario.log(Status.PASS, "Opened the products page");
    }

    @When("the user opens the add-product form")
    public void the_user_opens_the_add_product_form() {
        produitsPage.openAddForm();
        Hooks._scenario.log(Status.PASS, "Opened the add-product form");
    }

    @And("the user enters the product name {string}")
    public void the_user_enters_the_product_name(String name) {
        produitsPage.enterName(name);
        Hooks._scenario.log(Status.PASS, "Entered product name: " + name);
    }

    @And("the user enters the initial quantity {string}")
    public void the_user_enters_the_initial_quantity(String qty) {
        produitsPage.enterQuantity(qty);
        Hooks._scenario.log(Status.PASS, "Entered quantity: " + qty);
    }

    @And("the user enters the unit price {string}")
    public void the_user_enters_the_unit_price(String price) {
        produitsPage.enterUnitPrice(price);
        Hooks._scenario.log(Status.PASS, "Entered unit price: " + price);
    }

    @And("the user submits the product form")
    public void the_user_submits_the_product_form() {
        produitsPage.submit();
        Hooks._scenario.log(Status.PASS, "Submitted the product form");
    }
}
