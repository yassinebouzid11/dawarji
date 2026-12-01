@Clients @skip
Feature: Client Management
  As a company manager
  I want to add clients
  So that orders and deliveries can be assigned to them

  Background:
    Given the user is logged in

  @CreateClient
  Scenario Outline: Create a client with valid data
    Given the user is on the clients page
    When the user opens the add-client form
    And the user enters the client name "<name>"
    And the user enters the client email "<email>"
    And the user enters the client phone "<phone>"
    And the user enters the client address "<address>"
    And the user submits the client form
    Then a success message should be shown

    Examples:
      # Note: each run creates a real client in the DB.
      | name        | email           | phone    | address     |
      | Test Client | client@test.com | 22000000 | 10 Rue Test |

  @ClientValidation
  Scenario: Client creation is blocked when the name is missing
    Given the user is on the clients page
    When the user opens the add-client form
    And the user enters the client email "x@test.com"
    And the user submits the client form
    Then a field validation error should be shown
