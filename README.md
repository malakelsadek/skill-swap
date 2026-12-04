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
| Courses, invoices, payments, refunds, payroll, budget | local storage until their pages are moved to the API |

Back-end details and how to add endpoints: [backend/README.md](backend/README.md).
