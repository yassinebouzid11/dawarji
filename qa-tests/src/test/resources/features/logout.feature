@Logout @skip
Feature: Dashboard Logout
  As a logged-in staff member
  I want to log out
  So that my session is closed and I return to the login screen

  Scenario: A logged-in user can log out
    Given the user is logged in
    When the user clicks the logout button
    Then the user should be redirected to the login page
