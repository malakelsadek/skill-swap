<?php

use App\Http\Middleware\EnsureRole;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // Sanctum SPA mode: the Angular app logs in with a server session cookie plus CSRF protection.
        $middleware->statefulApi();
        // These two cookies hold a username / category that Angular reads, so they stay unencrypted.
        $middleware->encryptCookies(except: ['sw_remember', 'sw_last_category']);
        $middleware->alias(['role' => EnsureRole::class]);
        // This is an API only: never redirect an unauthenticated request to a login page.
        $middleware->redirectGuestsTo(fn () => null);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(fn (Request $request) => $request->is('api/*'));
        // Also covers a missing database record, without leaking model or table names.
        $exceptions->render(fn (NotFoundHttpException $e, Request $request) => $request->is('api/*')
            ? response()->json(['message' => 'Request not found'], 404)
            : null);
    })->create();
