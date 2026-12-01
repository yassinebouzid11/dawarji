@Ventes @skip
Feature: Sale Management
  As a company manager
  I want to record direct sales
  So that walk-in purchases are tracked and stock is updated

  Background:
    Given the user is logged in

  @CreateSale
  Scenario Outline: Create a sale for a walk-in client with a product
    Given the user is on the sales page
    When the user opens the add-sale form
    And the user enters the sale client name "<client>"
    And the user adds a product line
    And the user selects the first product
    And the user sets the quantity to "1"
    And the user submits the sale form
    Then a success message should be shown

    Examples:
      | client        |
      | Walk-in Buyer |

  @SaleValidation
  Scenario: Sale creation is blocked without a client name or product
    Given the user is on the sales page
    When the user opens the add-sale form
    And the user submits the sale form
    Then a field validation error should be shown
