@Login @skip
Feature: Dashboard Login
  As a Dawarji staff member
  I want to sign in to the dashboard
  So that I can access the management area

  @ValidCredentials
  Scenario Outline: Successful login redirects to the dashboard
    Given the user is on the login page
    When the user enters the email "<email>"
    And the user enters the password "<password>"
    And the user clicks the sign-in button
    Then the user should be redirected to the dashboard

    Examples:
      | email             | password  |
      | yassine@gmail.com | yassine*  |

  @InvalidCredentials
  Scenario Outline: Login fails with wrong credentials
    Given the user is on the login page
    When the user enters the email "<email>"
    And the user enters the password "<password>"
    And the user clicks the sign-in button
    Then the user should see a login error message

    Examples:
      | email               | password       |
      | nobody@dawarji.com  | wrongpassword  |

  @EmptyEmailValidation
  Scenario: Client-side validation blocks an empty email
    Given the user is on the login page
    When the user enters the password "somepassword"
    And the user clicks the sign-in button
    Then the user should see a field validation error
