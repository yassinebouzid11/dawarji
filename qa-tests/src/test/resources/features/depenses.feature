@Depenses @skip
Feature: Expense Management
  As a company manager
  I want to record expenses
  So that spending is tracked against the business

  Background:
    Given the user is logged in

  @CreateExpense
  Scenario Outline: Create an expense with valid data
    Given the user is on the expenses page
    When the user opens the add-expense form
    And the user enters the expense description "<description>"
    And the user enters the expense location "<location>"
    And the user enters the expense amount "<amount>"
    And the user submits the expense form
    Then a success message should be shown

    Examples:
      # Note: each run creates a real expense in the DB.
      | description  | location | amount |
      | Test Expense | Sousse   | 25.0   |

  @ExpenseValidation
  Scenario: Expense creation is blocked when required fields are missing
    Given the user is on the expenses page
    When the user opens the add-expense form
    And the user enters the expense location "Sousse"
    And the user submits the expense form
    Then a field validation error should be shown
