<?php

namespace Tests\Feature;

use App\Models\BudgetEntry;
use App\Models\Invoice;
use App\Models\Refund;
use App\Models\Staff;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Accounting API: payroll, budget, payouts and refunds. Uses the demo seed (see DatabaseSeeder). */
class AccountingTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withHeader('Origin', 'http://localhost:4200');
        $this->seed();
    }

    private function as(string $role): static
    {
        // Sanctum's guard remembers the first user it saw, so forget it before switching roles inside one test.
        $this->app['auth']->forgetGuards();

        return $this->actingAs(User::where('role', $role)->firstOrFail(), 'web');
    }

    private function newStaff(array $extra = []): array
    {
        return $extra + ['name' => 'Test Person', 'role' => 'QA', 'baseSalary' => 5000, 'allowances' => 100, 'deductions' => 50];
    }

    // ---- access control ----

    public function test_only_accountant_and_admin_reach_the_accounting_api(): void
    {
        $urls = ['/api/staff', '/api/payroll/report?month=2026-11', '/api/budget', '/api/payouts', '/api/refunds'];

        foreach ($urls as $url) {
            $this->getJson($url)->assertUnauthorized();
        }
        foreach (['student', 'instructor'] as $role) {
            foreach ($urls as $url) {
                $this->as($role)->getJson($url)->assertForbidden()->assertJsonPath('message', 'You are not allowed to do this');
            }
        }
        foreach (['accountant', 'admin'] as $role) {
            foreach ($urls as $url) {
                $this->as($role)->getJson($url)->assertOk();
            }
        }
    }

    public function test_a_student_cannot_change_accounting_data(): void
    {
        $this->as('student')->postJson('/api/staff', $this->newStaff())->assertForbidden();
        $this->as('student')->deleteJson('/api/staff/1')->assertForbidden();
        $this->as('student')->postJson('/api/refunds/1/approve')->assertForbidden();
        $this->assertSame('pending', Refund::first()->status);
        $this->assertSame(4, Staff::count());
    }

    // ---- staff payroll ----

    public function test_staff_can_be_added_edited_and_deleted(): void
    {
        $id = $this->as('accountant')->postJson('/api/staff', $this->newStaff())
            ->assertCreated()->assertJsonPath('staff.baseSalary', 5000)->json('staff.id');

        $this->as('accountant')->putJson("/api/staff/$id", $this->newStaff(['baseSalary' => 6000]))
            ->assertOk()->assertJsonPath('staff.baseSalary', 6000);
        $this->assertSame(6000.0, Staff::find($id)->base_salary);

        $this->as('accountant')->deleteJson("/api/staff/$id")->assertOk();
        $this->assertNull(Staff::find($id));
        $this->as('accountant')->deleteJson("/api/staff/$id")->assertNotFound()->assertJsonPath('message', 'Request not found');
    }

    public function test_staff_input_is_validated(): void
    {
        $this->as('accountant')->postJson('/api/staff', $this->newStaff(['name' => '']))->assertUnprocessable()->assertJsonValidationErrors('name');
        $this->as('accountant')->postJson('/api/staff', $this->newStaff(['baseSalary' => -1]))->assertUnprocessable()->assertJsonValidationErrors('baseSalary');
        $this->as('accountant')->postJson('/api/staff', $this->newStaff(['deductions' => 9999]))
            ->assertUnprocessable()->assertJsonPath('message', 'Deductions cannot be more than salary plus allowances');
        $this->assertSame(4, Staff::count());
    }

    public function test_the_monthly_report_lists_net_pay_and_the_total(): void
    {
        $response = $this->as('accountant')->getJson('/api/payroll/report?month=2026-11')->assertOk()
            ->assertJsonPath('month', '2026-11')->assertJsonCount(4, 'lines')
            ->assertJsonPath('lines.0.net', 12800); // 12000 + 1500 - 700
        $this->assertEquals(array_sum(array_column($response->json('lines'), 'net')), $response->json('totalNet'));

        $this->as('accountant')->getJson('/api/payroll/report?month=november')->assertUnprocessable();
        $this->as('accountant')->getJson('/api/payroll/report')->assertUnprocessable();
    }

    // ---- department budget ----

    public function test_budget_returns_entries_and_a_summary_per_department(): void
    {
        $summary = collect($this->as('accountant')->getJson('/api/budget')->assertOk()->assertJsonCount(11, 'entries')->json('summary'))->keyBy('department');

        $this->assertEquals(['income' => 42000, 'expenses' => 9000, 'marketing' => 5000, 'refunds' => 0, 'net' => 28000], collect($summary['Design'])->except('department')->all());
        $this->assertEquals(58000 - 12000 - 8000 - 2500, $summary['Business']['net']);
        $this->assertEquals(76000 - 15000 - 11000 - 3200, $summary['Programming']['net']);
    }

    public function test_budget_entries_can_be_added_and_deleted_and_are_validated(): void
    {
        $entry = ['department' => 'Design', 'type' => 'income', 'amount' => 100.5, 'date' => '2026-11-01', 'note' => 'Workshop'];
        $id = $this->as('accountant')->postJson('/api/budget/entries', $entry)->assertCreated()->assertJsonPath('entry.date', '2026-11-01')->json('entry.id');

        $this->as('accountant')->deleteJson("/api/budget/entries/$id")->assertOk();
        $this->assertNull(BudgetEntry::find($id));

        foreach ([['department' => 'Cooking'], ['type' => 'gift'], ['amount' => 0], ['date' => '01/11/2026'], ['note' => '']] as $bad) {
            $this->as('accountant')->postJson('/api/budget/entries', $bad + $entry)->assertUnprocessable();
        }
        $this->assertSame(11, BudgetEntry::count());
    }

    // ---- instructor payouts ----

    public function test_payouts_give_each_instructor_70_percent_of_paid_course_sales(): void
    {
        // Seed: paid course invoices 1 (course 7), 3 (courses 4, 8) and 5 (course 3). Pending and subscription invoices are ignored.
        $report = $this->as('accountant')->getJson('/api/payouts')->assertOk()->assertJsonCount(2, 'rows')->json();
        $rows = collect($report['rows'])->keyBy('instructorId');

        $this->assertEquals(['sales' => 1, 'gross' => 69.99, 'earned' => 48.99, 'platform' => 21.0], collect($rows[5])->only(['sales', 'gross', 'earned', 'platform'])->all());
        $this->assertEquals(['sales' => 3, 'gross' => 159.97, 'earned' => 111.97, 'platform' => 48.0], collect($rows[6])->only(['sales', 'gross', 'earned', 'platform'])->all());
        $this->assertEquals(229.96, $report['totalGross']);
        $this->assertEquals(160.96, $report['totalEarned']);
        $this->assertEquals(69.0, $report['totalPlatform']);
    }

    // ---- refunds ----

    public function test_refund_requests_are_listed_with_student_and_courses(): void
    {
        $this->as('accountant')->getJson('/api/refunds')->assertOk()
            ->assertJsonPath('refunds.0.studentName', 'Sara Student')
            ->assertJsonPath('refunds.0.status', 'pending')
            ->assertJsonPath('refunds.0.courses.0', 'Motion Graphics Basics');
    }

    public function test_approving_a_refund_updates_the_invoice_budget_and_payouts_together(): void
    {
        $refund = Refund::firstOrFail(); // invoice 5: Motion Graphics Basics (Design, 39.99, instructor 6)
        $this->as('accountant')->postJson("/api/refunds/{$refund->id}/approve")->assertOk()->assertJsonPath('refund.status', 'approved');

        $this->assertSame('approved', $refund->fresh()->status);
        $this->assertSame('refunded', Invoice::find(5)->status);
        $this->assertDatabaseHas('budget_entries', ['department' => 'Design', 'type' => 'refund', 'amount' => 39.99]);

        $row = collect($this->as('accountant')->getJson('/api/payouts')->json('rows'))->keyBy('instructorId')[6];
        $this->assertEquals(83.98, $row['earned']); // 111.97 - 27.99: the refunded sale no longer counts
    }

    public function test_a_refund_cannot_be_decided_twice(): void
    {
        $id = Refund::firstOrFail()->id;
        $this->as('accountant')->postJson("/api/refunds/$id/approve")->assertOk();

        $this->as('accountant')->postJson("/api/refunds/$id/approve")->assertStatus(409)->assertJsonPath('message', 'This request was already decided');
        $this->as('accountant')->postJson("/api/refunds/$id/reject")->assertStatus(409);
        $this->assertSame(1, BudgetEntry::where('type', 'refund')->where('note', 'like', 'Refund for invoice #5%')->count());
    }

    public function test_only_a_paid_invoice_can_be_refunded_and_nothing_changes_when_it_fails(): void
    {
        $refund = Refund::create(['invoice_id' => 2, 'student_id' => 3, 'reason' => 'Test', 'status' => 'pending', 'date' => now()]); // invoice 2 is pending
        $before = BudgetEntry::count();

        $this->as('accountant')->postJson("/api/refunds/{$refund->id}/approve")->assertStatus(422)->assertJsonPath('message', 'Only paid invoices can be refunded');
        $this->assertSame('pending', $refund->fresh()->status);
        $this->assertSame('pending', Invoice::find(2)->status);
        $this->assertSame($before, BudgetEntry::count());
    }

    public function test_rejecting_leaves_the_invoice_and_budget_alone(): void
    {
        $id = Refund::firstOrFail()->id;
        $before = BudgetEntry::count();

        $this->as('admin')->postJson("/api/refunds/$id/reject")->assertOk()->assertJsonPath('refund.status', 'rejected');
        $this->assertSame('paid', Invoice::find(5)->status);
        $this->assertSame($before, BudgetEntry::count());
    }

    public function test_an_unknown_refund_gives_a_clear_message(): void
    {
        $this->as('accountant')->postJson('/api/refunds/999/approve')->assertNotFound()->assertJsonPath('message', 'Request not found');
    }
}