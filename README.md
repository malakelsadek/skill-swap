# SkillSwap

Online course marketplace by team **GYMM** (Web Programming, Winter 2026). Instructors publish courses, students buy them or subscribe, and accountants and admins run payroll, budget, payouts and refunds.

- **Front end:** Angular 21 (this folder)
- **Back end:** Laravel 12 REST API with MySQL (`backend/`)

## Setup

Clone into a **short path** such as `C:\dev\skill-swap`. Deep folders (for example inside OneDrive) break the Composer install on Windows.

You need Node.js, Google Chrome, [XAMPP](https://www.apachefriends.org) (PHP 8.2 and MySQL) and [Composer](https://getcomposer.org). In `C:\xampp\php\php.ini`, remove the `;` in front of `extension=zip`.

Run the commands below in PowerShell. Open a new window after installing Composer, so `php` and `composer` are found.

1. Start **MySQL** in the XAMPP Control Panel and create the database:

```bash
C:\xampp\mysql\bin\mysql.exe -u root -e "CREATE DATABASE skillswap"
```

2. Back end:

```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
php artisan migrate --seed
```

3. Front end, from the project root:

```bash
npm install
```

## Run

Two terminals:

```bash
cd backend
php artisan serve
```

```bash
npm start
```

Open http://localhost:4200. Angular forwards `/api` to the back end on port 8000 (`proxy.conf.json`).

## Demo accounts

`admin`, `accountant`, `student1`, `student2`, `instructor1`, `instructor2`. Password: `Pass1234`.

## Tests

| What | Command |
|---|---|
| Angular unit tests (Jasmine/Karma) | `npm test` (or `npm run test:ci` for headless) |
| Laravel integration tests (PHPUnit) | `php artisan test` (inside `backend/`) |

## Chat assistant (optional)

Put a free key from [Google AI Studio](https://aistudio.google.com/apikey) in `backend/.env` as `CHAT_API_KEY=`, then restart `php artisan serve`. The key stays on the server. Without it, the chat says it is unavailable and everything else works.

## Layout

```
backend/            Laravel: routes/api.php, app/, database/migrations and seeders, tests/
src/app/core/       services, guards, API interceptor, models
src/app/features/   one folder per area (auth, profile, admin, courses, instructor, student, accounting)
src/app/shared/     chat widget and small shared components
```

## Where data lives

| Data | Where |
|---|---|
| Users | MySQL, through the API |
| Login | server session, HttpOnly cookie |
| Remember me (username), last category | cookies |
| Chat history | session storage |
| Courses, enrollments, invoices, payments, refunds, payroll, budget | MySQL, through the API |
| Shopping cart | Laravel session, so it follows the signed-in student across pages |

## Courses and instructor earnings

The catalog and course detail are public. The catalog sends its search, category and sort to Laravel. Instructors can update and delete their own courses, and administrators can manage all courses and choose an instructor when adding one. Deleting a course takes it off the catalog and preserves invoice history. Earnings use paid course invoices and round the 70% share on each sale before adding it up.

### LogRocket case study

Set the `logrocket-app-id` meta tag in `src/index.html` to the team's public LogRocket app ID (`org/app`). Leave the tag empty to keep analytics off. LogRocket captures timings for only the three read endpoints below. The SDK removes query strings, headers, and bodies and disables replay, console capture and IP capture. The app also sends a custom event for each of the three actions with one numeric field, `durationMs`.

| Event | Match the end of the network URL | Sample action |
|---|---|---|
| `CatalogResponse` | `/api/courses` | Open Courses or change the search, category or sort |
| `CourseDetailResponse` | `/api/courses/detail` | Open a course from the catalog |
| `InstructorEarningsResponse` | `/api/instructor/earnings` | Sign in as an instructor and open Earnings |

In LogRocket, create three Timeseries charts using Average and Network Request Duration. Match the end of each URL as listed above and use the same time range for each chart. For the case study, run the three actions several times using demo accounts, then repeat them with browser network throttling enabled. Record the sample count and timing for both runs, and capture the charts for the report. See [LogRocket Timeseries](https://docs.logrocket.com/docs/timeseries-1).

Back-end details and how to add endpoints: [backend/README.md](backend/README.md).
