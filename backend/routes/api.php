<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\CartController;
use App\Http\Controllers\CheckoutController;
use App\Http\Controllers\CourseController;
use App\Http\Controllers\InstructorEarningsController;
use App\Http\Controllers\EnrollmentController;
use App\Http\Controllers\InvoiceController;
use App\Http\Controllers\PaymentController;
use App\Http\Controllers\RefundRequestController;
use App\Http\Controllers\SubscriptionController;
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
Route::get('/courses', [CourseController::class, 'index']);
Route::get('/courses/{course}', [CourseController::class, 'show'])->whereNumber('course');

// Logged in
Route::middleware('auth:sanctum')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/profile', [ProfileController::class, 'show']);
    Route::put('/profile', [ProfileController::class, 'update']);
    Route::delete('/profile', [ProfileController::class, 'destroy']);

    // Admin
    Route::get('/users', [UserController::class, 'index'])->middleware('role:admin');

    Route::middleware('role:instructor,admin')->group(function () {
        Route::post('/courses', [CourseController::class, 'store']);
        Route::patch('/courses/{course}', [CourseController::class, 'update'])->whereNumber('course');
        Route::delete('/courses/{course}', [CourseController::class, 'destroy'])->whereNumber('course');
        Route::get('/instructor/earnings', InstructorEarningsController::class);
    });
    Route::get('/instructors', [CourseController::class, 'instructors'])->middleware('role:admin');

    // Member 3: student purchases (students only)
    Route::middleware('role:student')->group(function () {
        Route::get('/cart', [CartController::class, 'show']);
        Route::post('/cart', [CartController::class, 'add']);
        Route::delete('/cart', [CartController::class, 'clear']);
        Route::delete('/cart/{courseId}', [CartController::class, 'remove'])->whereNumber('courseId');
        Route::post('/checkout', [CheckoutController::class, 'store']);
        Route::post('/invoices/{invoice}/pay', [InvoiceController::class, 'pay'])->whereNumber('invoice');
        Route::get('/payments', [PaymentController::class, 'index']);
        Route::get('/enrollments', [EnrollmentController::class, 'index']);
        Route::get('/refund-requests', [RefundRequestController::class, 'index']);
        Route::post('/refund-requests', [RefundRequestController::class, 'store']);
        Route::get('/subscription', [SubscriptionController::class, 'show']);
        Route::post('/subscription', [SubscriptionController::class, 'store']);
    });
    // Students read their own invoices; accountants and admins read all of them.
    Route::get('/invoices', [InvoiceController::class, 'index'])->middleware('role:student,accountant,admin');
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
