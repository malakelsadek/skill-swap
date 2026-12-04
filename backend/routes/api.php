<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\ChatController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\UserController;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\BudgetController;
use App\Http\Controllers\PayoutController;
use App\Http\Controllers\RefundController;
use App\Http\Controllers\StaffController;

// Public
Route::get('/init', [AuthController::class, 'init']);
Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:10,1');
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:10,1');
Route::post('/chat', ChatController::class)->middleware('throttle:15,1'); // limited so nobody can drain the key

// Logged in
Route::middleware('auth:sanctum')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/profile', [ProfileController::class, 'show']);
    Route::put('/profile', [ProfileController::class, 'update']);
    Route::delete('/profile', [ProfileController::class, 'destroy']);

    // Admin
    Route::get('/users', [UserController::class, 'index'])->middleware('role:admin');

    // Members 2-4: add your routes in this group and protect them with ->middleware('role:...').
        // Member 4: accounting (accountant and admin only)
    Route::middleware('role:accountant,admin')->group(function () {
        Route::get('/staff', [StaffController::class, 'index']);
        Route::post('/staff', [StaffController::class, 'store']);
        Route::put('/staff/{staff}', [StaffController::class, 'update']);
        Route::delete('/staff/{staff}', [StaffController::class, 'destroy']);
        Route::get('/payroll/report', [StaffController::class, 'report']);

        Route::get('/budget', [BudgetController::class, 'index']);
        Route::post('/budget/entries', [BudgetController::class, 'store']);
        Route::delete('/budget/entries/{budgetEntry}', [BudgetController::class, 'destroy']);

        Route::get('/payouts', [PayoutController::class, 'index']);

        Route::get('/refunds', [RefundController::class, 'index']);
        Route::post('/refunds/{refund}/approve', [RefundController::class, 'approve']);
        Route::post('/refunds/{refund}/reject', [RefundController::class, 'reject']);
    });

});
