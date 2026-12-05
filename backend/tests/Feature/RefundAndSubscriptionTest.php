<?php

namespace Tests\Feature;

use App\Mail\SubscriptionConfirmation;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

/**
 * Member 3: refund requests and subscriptions.
 * Demo data: Sara (student1) has a pending refund request on her paid invoice #5 and owns paid invoices #1 and #5;
 * Omar (student2) has an active subscription. Each test signs in ONE user.
 */
class RefundAndSubscriptionTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withHeader('Origin', 'http://localhost:4200');
        $this->seed(DatabaseSeeder::class);
    }

    private function signIn(string $username): void
    {
        $this->actingAs(User::firstWhere('username', $username));
    }

    // ---------- refund requests ----------

    public function test_refund_routes_are_for_students_only(): void
    {
        $this->getJson('/api/refund-requests')->assertUnauthorized();
        $this->signIn('accountant');
        $this->getJson('/api/refund-requests')->assertForbidden();
        $this->postJson('/api/refund-requests', ['invoiceId' => 1, 'reason' => 'Changed my mind'])->assertForbidden();
    }

    public function test_a_student_sees_only_their_own_refund_requests(): void
    {
        $this->signIn('student1');
        $this->getJson('/api/refund-requests')->assertOk()->assertJsonCount(1, 'refunds')->assertJsonPath('refunds.0.invoiceId', 5);
    }

    public function test_a_student_without_requests_sees_an_empty_list(): void
    {
        $this->signIn('student2');
        $this->getJson('/api/refund-requests')->assertOk()->assertJsonCount(0, 'refunds');
    }

    public function test_requesting_a_refund_on_a_paid_invoice(): void
    {
        $this->signIn('student1');
        $this->postJson('/api/refund-requests', ['invoiceId' => 1, 'reason' => 'The course was too advanced'])->assertCreated()
            ->assertJsonPath('refund.status', 'pending')
            ->assertJsonPath('refund.invoiceId', 1);
        $this->assertDatabaseHas('refunds', ['invoice_id' => 1, 'student_id' => 3, 'status' => 'pending']);

        $this->postJson('/api/refund-requests', ['invoiceId' => 1, 'reason' => 'Asking a second time'])
            ->assertStatus(422)->assertJsonPath('message', 'A refund was already requested for this invoice');
    }

    public function test_refund_rules_and_validation(): void
    {
        $this->signIn('student1');
        $this->postJson('/api/refund-requests', ['invoiceId' => 2, 'reason' => 'Not paid yet, so no'])
            ->assertStatus(422)->assertJsonPath('message', 'Only paid invoices can be refunded'); // invoice 2 is pending
        $this->postJson('/api/refund-requests', ['invoiceId' => 5, 'reason' => 'Already requested'])->assertStatus(422); // pending request exists
        $this->postJson('/api/refund-requests', ['invoiceId' => 1, 'reason' => 'abc'])->assertStatus(422); // too short
        $this->postJson('/api/refund-requests', ['invoiceId' => 1, 'reason' => str_repeat('x', 501)])->assertStatus(422); // too long
        $this->postJson('/api/refund-requests', ['reason' => 'No invoice id given'])->assertStatus(422);
    }

    public function test_nobody_can_request_a_refund_on_another_students_invoice(): void
    {
        $this->signIn('student2');
        $this->postJson('/api/refund-requests', ['invoiceId' => 1, 'reason' => 'This is not my invoice'])->assertNotFound();
        $this->assertDatabaseCount('refunds', 1);
    }

    public function test_after_a_rejection_the_student_may_ask_again(): void
    {
        DB::table('refunds')->where('invoice_id', 5)->update(['status' => 'rejected']);
        $this->signIn('student1');
        $this->postJson('/api/refund-requests', ['invoiceId' => 5, 'reason' => 'Here is more detail'])->assertCreated();
    }

    public function test_after_an_approval_the_student_cannot_ask_again(): void
    {
        DB::table('refunds')->where('invoice_id', 5)->update(['status' => 'approved']);
        $this->signIn('student1');
        $this->postJson('/api/refund-requests', ['invoiceId' => 5, 'reason' => 'Asking after approval'])->assertStatus(422);
    }

    // ---------- subscriptions ----------

    public function test_subscription_routes_are_for_students_only(): void
    {
        $this->getJson('/api/subscription')->assertUnauthorized();
        $this->signIn('accountant');
        $this->getJson('/api/subscription')->assertForbidden();
    }

    public function test_subscribing_now_starts_the_plan_at_the_server_price_and_sends_an_email(): void
    {
        Mail::fake();
        $this->signIn('student1');
        $this->getJson('/api/subscription')->assertOk()->assertJsonPath('subscription', null)->assertJsonPath('price', 19.99);

        $this->postJson('/api/subscription', ['pay' => true, 'total' => 0.01])->assertCreated()
            ->assertJsonPath('message', 'You are subscribed')
            ->assertJsonPath('invoice.status', 'paid')
            ->assertJsonPath('invoice.type', 'subscription')
            ->assertJsonPath('invoice.total', 19.99)
            ->assertJsonPath('subscription.active', true);

        $this->assertDatabaseHas('payments', ['student_id' => 3, 'amount' => 19.99]);
        $this->getJson('/api/subscription')->assertJsonPath('subscription.active', true);
        Mail::assertSent(SubscriptionConfirmation::class, fn ($mail) => $mail->hasTo('sara@skillswap.test'));
        Mail::assertSentCount(1);

        $this->postJson('/api/subscription', ['pay' => true])
            ->assertStatus(422)->assertJsonPath('message', 'You already have an active subscription');
    }

    public function test_pay_later_waits_and_the_email_comes_when_it_is_paid(): void
    {
        Mail::fake();
        $this->signIn('student1');
        $id = $this->postJson('/api/subscription', ['pay' => false])->assertCreated()
            ->assertJsonPath('invoice.status', 'pending')->json('invoice.id');

        Mail::assertNothingSent();
        $this->getJson('/api/subscription')->assertJsonPath('subscription', null);
        $this->postJson('/api/subscription')->assertStatus(422); // one pending subscription invoice is enough

        $this->postJson("/api/invoices/$id/pay")->assertOk();
        $this->getJson('/api/subscription')->assertJsonPath('subscription.active', true);
        Mail::assertSentCount(1);
    }

    public function test_an_active_subscriber_cannot_subscribe_again(): void
    {
        $this->signIn('student2');
        $this->getJson('/api/subscription')->assertJsonPath('subscription.active', true);
        $this->postJson('/api/subscription', ['pay' => true])->assertStatus(422);
        $this->postJson('/api/subscription', ['pay' => 'abc'])->assertStatus(422);
        $this->assertSame(1, DB::table('invoices')->where('student_id', 4)->where('type', 'subscription')->count());
    }

    public function test_a_mail_problem_never_undoes_the_payment(): void
    {
        Mail::shouldReceive('to')->andThrow(new \RuntimeException('mail server is down'));
        $this->signIn('student1');
        $this->postJson('/api/subscription', ['pay' => true])->assertCreated()->assertJsonPath('invoice.status', 'paid');
    }
}