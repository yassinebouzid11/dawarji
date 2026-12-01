# Dawarji QA — Selenium + Cucumber (BDD)

End-to-end UI tests for the **Dawarji dashboard** (`dashboard/`), using the same
stack as the reference QA project: Selenium WebDriver + Cucumber (Gherkin) with the
Page Object Model and ExtentReports HTML reporting.

## Stack

| Concern        | Tool                                  |
|----------------|---------------------------------------|
| Browser driver | Selenium 4 + WebDriverManager (Chrome)|
| BDD            | Cucumber 7 (java + junit)             |
| Runner         | JUnit 4 (`@RunWith(Cucumber.class)`)  |
| Assertions     | JUnit 5 (`Assertions`)                |
| Reporting      | ExtentReports (Spark, dark theme)     |
| Build          | Maven (Java 17)                       |

## Project layout

```
qa-tests/
├─ pom.xml
└─ src/
   ├─ main/java/
   │  ├─ config/Config.java          # reads config.properties
   │  └─ pages/LoginPage.java        # Page Object (one per screen)
   └─ test/
      ├─ java/
      │  ├─ base/TestBase.java       # WebDriver lifecycle + screenshots
      │  ├─ report/ExtentManager.java
      │  ├─ runners/TestRunner.java  # mvn test entry point
      │  └─ stepdefinitions/
      │     ├─ Hooks.java            # @Before/@After (glue)
      │     └─ LoginSteps.java       # Gherkin -> Java
      └─ resources/
         ├─ config.properties        # URL, credentials, headless flag
         └─ features/login.feature   # scenarios
```

## Prerequisites

1. **JDK 17+** and **Maven** installed (`java -version`, `mvn -v`).
2. **Google Chrome** installed (WebDriverManager downloads the matching driver).
3. The app under test must be **running locally**:
   - Backend: `cd backend && npm run dev` (expected on `http://localhost:5000`)
   - Dashboard: `cd dashboard && npm run dev` (expected on `http://localhost:5173`)

## Configure

Edit `src/test/resources/config.properties` and set **real credentials** that exist
in your backend DB:

```properties
valid.email=your-admin@example.com
valid.password=your-real-password
```

The `@ValidCredentials` example table in `login.feature` uses the same values —
update them there too (Cucumber reads the values from the feature, not the config).

Set `headless=true` to run without opening a browser window (useful on CI).

## Features covered

| Feature file       | Tag          | Scenarios                                           |
|--------------------|--------------|-----------------------------------------------------|
| `login.feature`    | `@Login`     | valid login, invalid login, empty-email validation  |
| `logout.feature`   | `@Logout`    | logout returns to the login page                    |
| `produits.feature` | `@Produits`  | create product, name-required validation            |
| `clients.feature`  | `@Clients`   | create client, name-required validation             |
| `depenses.feature` | `@Depenses`  | create expense, required-fields validation          |
| `users.feature`    | `@Users`     | create user, email-required validation              |
| `commandes.feature`| `@Commandes` | create order (client+transporteur+product), validation |
| `ventes.feature`   | `@Ventes`    | create sale (walk-in client+product), validation    |

> The CRUD features share a `Given the user is logged in` background, which logs
> in using the `valid.*` credentials from `config.properties`. The "create"
> scenarios write **real rows** to your backend DB each run.

### Data prerequisites (for the "create" happy paths)

These full-create scenarios pick existing records from dropdowns, so the DB must
already contain them (run the earlier features first, or seed manually):

- **`@CreateOrder`** needs ≥1 client, ≥1 **TRANSPORTEUR** user, and ≥1 product.
- **`@CreateSale`** needs ≥1 product (the client is free-text / walk-in).
- **`@CreateUser`** needs a **unique** email each run (the server rejects duplicates).

> `/companies` is intentionally **not** covered: it is a SUPER_ADMIN-only screen,
> and the configured test account is a COMPANY_MANAGER. Add a `companies.feature`
> the same way if you point `config.properties` at a SUPER_ADMIN account.

## Run

```bash
cd qa-tests

# Run everything
mvn test

# Run one feature by its tag
mvn test -Dcucumber.filter.tags="@Login"
mvn test -Dcucumber.filter.tags="@Clients"

# Combine tags — e.g. only the happy-path creates
mvn test -Dcucumber.filter.tags="@CreateProduct or @CreateClient"
```

In VS Code you don't need `mvn`: open the **Testing** panel (flask icon) and run
`TestRunner`, or click the **Run** arrows next to scenarios in any `.feature` file.

## Reports & artifacts

- **ExtentReport** (rich HTML, step logs, failure screenshots):
  `target/extent-reports/DawarjiReport_<timestamp>.html`
- **Cucumber HTML**: `target/cucumber-report.html`
- **Failure screenshots**: `target/screenshots/`

## Extending — add a new screen

1. Create a Page Object in `main/java/pages/` (locators + action methods).
2. Add a `.feature` file under `test/resources/features/`.
3. Add matching step definitions in `test/java/stepdefinitions/`.

Remaining routes you could add next (same pattern):
`companies` (needs a SUPER_ADMIN account), plus read-only screens like
`audit`, `daily-summary`, and `forecast`.

> Tip: Dawarji's React forms mostly lack `id` attributes, so prefer stable
> locators — `type`, `name`, `placeholder`, `aria-*`, `autocomplete`, or a
> `data-testid` you add to the component — over brittle CSS class chains.
