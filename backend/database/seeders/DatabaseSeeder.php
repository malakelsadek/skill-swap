<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

// Same demo data as the Milestone 1 front end. Every demo account's password is "Pass1234".
class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        if (User::exists()) {
            return; // never overwrite real data
        }

        $users = [
            [1, 'admin', 'Alex Admin', 'admin@skillswap.test', 'admin', '0001'],
            [2, 'accountant', 'Amira Accountant', 'accountant@skillswap.test', 'accountant', '0002'],
            [3, 'student1', 'Sara Student', 'sara@skillswap.test', 'student', '1111'],
            [4, 'student2', 'Omar Student', 'omar@skillswap.test', 'student', '2222'],
            [5, 'instructor1', 'Dina Instructor', 'dina@skillswap.test', 'instructor', '3333'],
            [6, 'instructor2', 'Karim Instructor', 'karim@skillswap.test', 'instructor', '4444'],
        ];
        $password = Hash::make('Pass1234');
        foreach ($users as [$id, $username, $name, $email, $role, $last4]) {
            DB::table('users')->insert([
                'id' => $id, 'username' => $username, 'name' => $name, 'email' => $email, 'role' => $role,
                'password' => $password, 'card_holder' => $name, 'card_last4' => $last4, 'card_expiry' => '12/29',
                'favorite_categories' => '[]', 'created_at' => now(), 'updated_at' => now(),
            ]);
        }

        $courses = [
            [1, 'UI Design Fundamentals', 'Design', 49.99, 5, 'Learn layout, colour, typography and spacing, then design your first app screens in Figma.'],
            [2, 'Brand Identity Workshop', 'Design', 59.99, 5, 'Build a complete brand: logo, colour palette, type system and a one-page style guide.'],
            [3, 'Motion Graphics Basics', 'Design', 39.99, 6, 'Animate shapes and text for social media, from keyframes to exporting short clips.'],
            [4, 'Startup Business Planning', 'Business', 54.99, 6, 'Validate an idea, size the market and write a lean business plan investors can read in ten minutes.'],
            [5, 'Digital Marketing Essentials', 'Business', 44.99, 5, 'Plan campaigns across search, social and email, and measure what actually works.'],
            [6, 'Financial Literacy for Freelancers', 'Business', 29.99, 6, 'Price your work, track income and expenses, and understand taxes and invoices.'],
            [7, 'Web Development with Angular', 'Programming', 69.99, 5, 'Build a responsive single-page app with components, routing, forms and unit tests.'],
            [8, 'Python for Data Analysis', 'Programming', 64.99, 6, 'Clean, explore and visualise real datasets with pandas and matplotlib.'],
            [9, 'Git and Team Workflows', 'Programming', 24.99, 6, 'Branches, pull requests and merge conflicts: the Git habits that keep a team moving.'],
        ];
        foreach ($courses as [$id, $title, $category, $price, $instructor, $description]) {
            DB::table('courses')->insert([
                'id' => $id, 'title' => $title, 'category' => $category, 'price' => $price,
                'instructor_id' => $instructor, 'description' => $description, 'created_at' => now(), 'updated_at' => now(),
            ]);
        }

        $at = fn (string $day) => "$day 10:00:00";
        // [id, student, total, day, status, type, items as courseId => price]
        $invoices = [
            [1, 3, 69.99, '2026-10-20', 'paid', 'course', [7 => 69.99]],
            [2, 3, 49.99, '2026-11-03', 'pending', 'course', [1 => 49.99]],
            [3, 4, 119.98, '2026-10-25', 'paid', 'course', [4 => 54.99, 8 => 64.99]],
            [4, 4, 19.99, '2026-11-01', 'paid', 'subscription', []],
            [5, 3, 39.99, '2026-10-28', 'paid', 'course', [3 => 39.99]],
        ];
        foreach ($invoices as [$id, $student, $total, $day, $status, $type, $items]) {
            DB::table('invoices')->insert([
                'id' => $id, 'student_id' => $student, 'total' => $total, 'date' => $at($day),
                'status' => $status, 'type' => $type, 'created_at' => now(), 'updated_at' => now(),
            ]);
            foreach ($items as $course => $price) {
                DB::table('invoice_items')->insert(['invoice_id' => $id, 'course_id' => $course, 'price' => $price]);
                if ($status === 'paid') {
                    DB::table('enrollments')->insert(['student_id' => $student, 'course_id' => $course, 'date' => $at($day)]);
                }
            }
            if ($status === 'paid') {
                DB::table('payments')->insert(['invoice_id' => $id, 'student_id' => $student, 'amount' => $total, 'date' => $at($day)]);
            }
        }
        DB::table('subscriptions')->insert(['student_id' => 4, 'invoice_id' => 4, 'starts_at' => $at('2026-11-01'), 'ends_at' => $at('2027-11-01')]);
        DB::table('refunds')->insert([
            'invoice_id' => 5, 'student_id' => 3, 'reason' => 'The course was not what I expected',
            'status' => 'pending', 'date' => $at('2026-10-30'),
        ]);

        foreach ([
            ['Nour Hassan', 'Support Lead', 12000, 1500, 700],
            ['Youssef Adel', 'Marketing Manager', 15000, 2000, 1000],
            ['Mona Fathy', 'Content Reviewer', 9000, 800, 400],
            ['Hady Samir', 'Platform Engineer', 18000, 2500, 1200],
        ] as [$name, $role, $base, $allowances, $deductions]) {
            DB::table('staff')->insert([
                'name' => $name, 'role' => $role, 'base_salary' => $base, 'allowances' => $allowances,
                'deductions' => $deductions, 'created_at' => now(), 'updated_at' => now(),
            ]);
        }

        foreach ([
            ['Design', 'income', 42000, '2026-10-05', 'Course sales'],
            ['Design', 'expense', 9000, '2026-10-08', 'Platform costs'],
            ['Design', 'marketing', 5000, '2026-10-10', 'Social ads'],
            ['Business', 'income', 58000, '2026-10-06', 'Course sales'],
            ['Business', 'expense', 12000, '2026-10-09', 'Content production'],
            ['Business', 'marketing', 8000, '2026-10-11', 'Search ads'],
            ['Business', 'refund', 2500, '2026-10-20', 'Refunds'],
            ['Programming', 'income', 76000, '2026-10-07', 'Course sales'],
            ['Programming', 'expense', 15000, '2026-10-12', 'Hosting and tools'],
            ['Programming', 'marketing', 11000, '2026-10-15', 'Influencer campaign'],
            ['Programming', 'refund', 3200, '2026-10-22', 'Refunds'],
        ] as [$department, $type, $amount, $date, $note]) {
            DB::table('budget_entries')->insert(compact('department', 'type', 'amount', 'date', 'note') + ['created_at' => now(), 'updated_at' => now()]);
        }
    }
}
