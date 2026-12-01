@Users @skip
Feature: User Management
  As a company manager
  I want to add users to my company
  So that repartiteurs and transporteurs can use the system

  Background:
    Given the user is logged in

  @CreateUser
  Scenario Outline: Create a user with valid data
    Given the user is on the users page
    When the user opens the add-user form
    And the user enters the user name "<name>"
    And the user enters the user email "<email>"
    And the user enters the user password "<password>"
    And the user submits the user form
    Then a success message should be shown

    Examples:
      # Email must be UNIQUE — change it before re-running, or the server
      # rejects the duplicate and no success toast appears.
      | name      | email                | password  |
      | Test User | testuser@dawarji.com | secret123 |

  @UserValidation
  Scenario: User creation is blocked when the email is missing
    Given the user is on the users page
    When the user opens the add-user form
    And the user enters the user name "No Email User"
    And the user enters the user password "secret123"
    And the user submits the user form
    Then a field validation error should be shown
