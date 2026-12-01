@Commandes
Feature: Order Management
  As a company manager
  I want to create delivery orders
  So that transporteurs can deliver products to clients

  Background:
    Given the user is logged in

  @CreateOrder
  Scenario: Create an order with an existing client, transporteur and product
    Given the user is on the orders page
    When the user opens the add-order form
    And the user selects the first client
    And the user selects the first transporteur
    And the user adds a product line
    And the user selects the first product
    And the user sets the quantity to "2"
    And the user submits the order form
    Then a success message should be shown

  @OrderValidation
  Scenario: Order creation is blocked when nothing is selected
    Given the user is on the orders page
    When the user opens the add-order form
    And the user submits the order form
    Then a field validation error should be shown
