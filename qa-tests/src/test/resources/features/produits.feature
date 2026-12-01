@Produits @skip
Feature: Product Management
  As a company manager
  I want to add products
  So that they are available for orders and sales

  Background:
    Given the user is logged in

  @CreateProduct
  Scenario Outline: Create a product with valid data
    Given the user is on the products page
    When the user opens the add-product form
    And the user enters the product name "<name>"
    And the user enters the initial quantity "<qty>"
    And the user enters the unit price "<price>"
    And the user submits the product form
    Then a success message should be shown

    Examples:
      # Note: each run creates a real product in the DB.
      | name         | qty | price |
      | Test Product | 50  | 12.5  |

  @ProductValidation
  Scenario: Product creation is blocked when the name is missing
    Given the user is on the products page
    When the user opens the add-product form
    And the user enters the initial quantity "10"
    And the user enters the unit price "5"
    And the user submits the product form
    Then a field validation error should be shown
