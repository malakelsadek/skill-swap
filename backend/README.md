# SkillSwap back end (Laravel 12 + MySQL)

Clone the repo into a **short path** (for example `C:\dev\skill-swap`). Deep folders break the Composer install on Windows.

## First run
Needs XAMPP (PHP 8.2, MySQL) with `extension=zip` enabled in `php.ini`, and Composer.

1. Start MySQL in the XAMPP control panel and create a database named `skillswap`.
2. In `backend/`:

```bash
composer install
cp .env.example .env
php artisan key:generate
php artisan migrate --seed
php artisan serve
```

Tests: `php artisan test` (uses an in-memory SQLite database).

Demo accounts: `admin`, `accountant`, `student1`, `student2`, `instructor1`, `instructor2`. Password: `Pass1234`.

## API so far
| Method | URL | Who |
|---|---|---|
| GET | /api/init | anyone (sets cookies, returns the current user) |
| POST | /api/register, /api/login | anyone |
| POST | /api/logout | logged in |
| GET, PUT, DELETE | /api/profile | logged in (own account) |
| GET | /api/users | admin |
| POST | /api/chat | anyone, rate limited (needs `CHAT_API_KEY` in `.env`) |

## Adding your endpoints (Members 2-4)
- Add routes inside the `auth:sanctum` group in `routes/api.php`; limit by role with `->middleware('role:accountant,admin')`.
- Tables and models already exist. Change the schema with a **new** migration, never by editing an old one.
- Authentication is a server session cookie (Sanctum SPA mode). Requests that change data need the CSRF token: the `/api/init` call at startup provides it and Angular sends it automatically.

## Running the whole app
Two terminals: `php artisan serve` in `backend/`, and `npm start` in the project root. Open http://localhost:4200. Angular forwards `/api` to port 8000 (`proxy.conf.json`).

Moving your pages to the API: use `HttpClient` with relative `/api/...` URLs. The CSRF token and error messages are handled for you (`core/api.interceptor.ts`). In tests, `signIn('student1')` from `src/app/testing.ts` logs a demo user in without a server.
