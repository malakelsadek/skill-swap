<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// All non-user tables, so every member can start from the same schema. The cart has no table: it lives in the server session.
return new class extends Migration
{
    private const CATEGORIES = ['Design', 'Business', 'Programming'];

    public function up(): void
    {
        Schema::create('courses', function (Blueprint $table) {
            $table->id();
            $table->string('title');
            $table->enum('category', self::CATEGORIES);
            $table->decimal('price', 8, 2);
            $table->foreignId('instructor_id')->constrained('users')->cascadeOnDelete();
            $table->text('description');
            $table->mediumText('thumbnail')->nullable();
            $table->timestamps();
        });

        Schema::create('invoices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('student_id')->constrained('users')->cascadeOnDelete();
            $table->decimal('total', 8, 2);
            $table->enum('status', ['pending', 'paid', 'refunded'])->default('pending');
            $table->enum('type', ['course', 'subscription'])->default('course');
            $table->dateTime('date');
            $table->timestamps();
        });

        Schema::create('invoice_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('invoice_id')->constrained()->cascadeOnDelete();
            // A deleted course must not erase sales history.
            $table->foreignId('course_id')->nullable()->constrained()->nullOnDelete();
            $table->decimal('price', 8, 2);
        });

        Schema::create('payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('invoice_id')->constrained()->cascadeOnDelete();
            $table->foreignId('student_id')->constrained('users')->cascadeOnDelete();
            $table->decimal('amount', 8, 2);
            $table->dateTime('date');
        });

        Schema::create('refunds', function (Blueprint $table) {
            $table->id();
            $table->foreignId('invoice_id')->constrained()->cascadeOnDelete();
            $table->foreignId('student_id')->constrained('users')->cascadeOnDelete();
            $table->string('reason', 500);
            $table->enum('status', ['pending', 'approved', 'rejected'])->default('pending');
            $table->dateTime('date');
        });

        Schema::create('enrollments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('student_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('course_id')->constrained()->cascadeOnDelete();
            $table->dateTime('date');
            $table->unique(['student_id', 'course_id']);
        });

        Schema::create('subscriptions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('student_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('invoice_id')->nullable()->constrained()->nullOnDelete();
            $table->dateTime('starts_at');
            $table->dateTime('ends_at');
        });

        Schema::create('staff', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('role');
            $table->decimal('base_salary', 10, 2);
            $table->decimal('allowances', 10, 2)->default(0);
            $table->decimal('deductions', 10, 2)->default(0);
            $table->timestamps();
        });

        Schema::create('budget_entries', function (Blueprint $table) {
            $table->id();
            $table->enum('department', self::CATEGORIES);
            $table->enum('type', ['income', 'expense', 'marketing', 'refund']);
            $table->decimal('amount', 12, 2);
            $table->date('date');
            $table->string('note');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        foreach (['budget_entries', 'staff', 'subscriptions', 'enrollments', 'refunds', 'payments', 'invoice_items', 'invoices', 'courses'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
