package stepdefinitions;

import base.TestBase;
import com.aventstack.extentreports.Status;
import io.cucumber.java.en.And;
import io.cucumber.java.en.Given;
import io.cucumber.java.en.When;
import pages.ClientsPage;

public class ClientsSteps {

    private final ClientsPage clientsPage = new ClientsPage(TestBase.getDriver());

    @Given("the user is on the clients page")
    public void the_user_is_on_the_clients_page() {
        clientsPage.open();
        Hooks._scenario.log(Status.PASS, "Opened the clients page");
    }

    @When("the user opens the add-client form")
    public void the_user_opens_the_add_client_form() {
        clientsPage.openAddForm();
        Hooks._scenario.log(Status.PASS, "Opened the add-client form");
    }

    @And("the user enters the client name {string}")
    public void the_user_enters_the_client_name(String name) {
        clientsPage.enterName(name);
        Hooks._scenario.log(Status.PASS, "Entered client name: " + name);
    }

    @And("the user enters the client email {string}")
    public void the_user_enters_the_client_email(String email) {
        clientsPage.enterEmail(email);
        Hooks._scenario.log(Status.PASS, "Entered client email: " + email);
    }

    @And("the user enters the client phone {string}")
    public void the_user_enters_the_client_phone(String phone) {
        clientsPage.enterPhone(phone);
        Hooks._scenario.log(Status.PASS, "Entered client phone: " + phone);
    }

    @And("the user enters the client address {string}")
    public void the_user_enters_the_client_address(String address) {
        clientsPage.enterAddress(address);
        Hooks._scenario.log(Status.PASS, "Entered client address: " + address);
    }

    @And("the user submits the client form")
    public void the_user_submits_the_client_form() {
        clientsPage.submit();
        Hooks._scenario.log(Status.PASS, "Submitted the client form");
    }
}
