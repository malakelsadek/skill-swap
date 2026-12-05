<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * Member 3: cart, checkout, invoices and payments.
 * Demo data: student1 (Sara, id 3) owns courses 7 and 3 and has a pending invoice for course 1;
 * student2 (Omar, id 4) owns courses 4 and 8. Each test signs in ONE user (switching users inside a test keeps the first one).
 */
class CommerceTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withHeader('Origin', 'http://localhost:4200'); // behave like the Angular app, so Sanctum gives the request a session
        $this->seed(DatabaseSeeder::class);
    }

    private function signIn(string $username): void
    {
        $this->actingAs(User::firstWhere('username', $username));
    }

    // ---------- who may use it ----------

    public function test_guests_are_stopped_with_401(): void
    {
        $this->getJson('/api/cart')->assertUnauthorized();
        $this->postJson('/api/checkout')->assertUnauthorized();
        $this->getJson('/api/invoices')->assertUnauthorized();
        $this->getJson('/api/payments')->assertUnauthorized();
    }

    public function test_only_students_may_use_the_cart_and_checkout(): void
    {
        $this->signIn('instructor1');
        $this->getJson('/api/cart')->assertForbidden();
        $this->postJson('/api/checkout')->assertForbidden();
        $this->getJson('/api/payments')->assertForbidden();
    }

    // ---------- cart ----------

    public function test_cart_add_remove_and_clear(): void
    {
        $this->signIn('student1');
        $this->getJson('/api/cart')->assertOk()->assertJsonPath('count', 0)->assertJsonPath('total', 0);

        $this->postJson('/api/cart', ['courseId' => 2])->assertCreated()->assertJsonPath('message', 'Added to your cart');
        $this->postJson('/api/cart', ['courseId' => 6])->assertCreated()
            ->assertJsonPath('count', 2)->assertJsonPath('total', 89.98);

        $this->deleteJson('/api/cart/2')->assertOk()->assertJsonPath('count', 1)->assertJsonPath('total', 29.99);
        $this->deleteJson('/api/cart')->assertOk()->assertJsonPath('count', 0);
    }

    public function test_cart_rejects_bad_input(): void
    {
        $this->signIn('student1');
        $this->postJson('/api/cart', [])->assertStatus(422);
        $this->postJson('/api/cart', ['courseId' => 'abc'])->assertStatus(422);
        $this->postJson('/api/cart', ['courseId' => 999])->assertNotFound();

        $this->postJson('/api/cart', ['courseId' => 7])->assertStatus(422)->assertJsonPath('message', 'You already own this course');

        $this->postJson('/api/cart', ['courseId' => 2])->assertCreated();
        $this->postJson('/api/cart', ['courseId' => 2])->assertStatus(422)->assertJsonPath('message', 'This course is already in your cart');
    }

    public function test_cart_prices_always_come_from_the_server(): void
    {
        $this->signIn('student1');
        $this->postJson('/api/cart', ['courseId' => 2, 'price' => 0.01, 'total' => 0.01])->assertCreated()
            ->assertJsonPath('total', 59.99);
    }

    // ---------- checkout ----------

    public function test_checkout_with_an_empty_cart_fails(): void
    {
        $this->signIn('student1');
        $this->postJson('/api/checkout', ['pay' => true])->assertStatus(422)->assertJsonPath('message', 'Your cart is empty');
    }

    public function test_pay_now_creates_a_paid_invoice_payment_and_enrollments(): void
    {
        $this->signIn('student1');
        $this->postJson('/api/cart', ['courseId' => 2])->assertCreated();
        $this->postJson('/api/cart', ['courseId' => 6])->assertCreated();

        $this->postJson('/api/checkout', ['pay' => true, 'total' => 0.01])->assertCreated()
            ->assertJsonPath('message', 'Payment successful')
            ->assertJsonPath('invoice.status', 'paid')
            ->assertJsonPath('invoice.type', 'course')
            ->assertJsonPath('invoice.total', 89.98)
            ->assertJsonCount(2, 'invoice.items');

        $this->assertDatabaseHas('payments', ['student_id' => 3, 'amount' => 89.98]);
        $this->assertDatabaseHas('enrollments', ['student_id' => 3, 'course_id' => 2]);
        $this->assertDatabaseHas('enrollments', ['student_id' => 3, 'course_id' => 6]);
        $this->getJson('/api/cart')->assertJsonPath('count', 0); // the cart is emptied afterwards
    }

    public function test_pay_later_leaves_a_pending_invoice_and_no_access(): void
    {
        $this->signIn('student1');
        $this->postJson('/api/cart', ['courseId' => 2])->assertCreated();

        $this->postJson('/api/checkout', ['pay' => false])->assertCreated()
            ->assertJsonPath('invoice.status', 'pending');

        $this->assertDatabaseMissing('enrollments', ['student_id' => 3, 'course_id' => 2]);
        $this->assertDatabaseCount('payments', 4); // the 4 seeded ones, nothing new
    }

    public function test_a_course_already_on_a_pending_invoice_cannot_be_bought_twice(): void
    {
        $this->signIn('student1');
        $this->postJson('/api/cart', ['courseId' => 1])->assertCreated(); // course 1 is on Sara's pending invoice #2

        $this->postJson('/api/checkout', ['pay' => true])->assertStatus(422);
        $this->assertSame(3, DB::table('invoices')->where('student_id', 3)->count()); // nothing was left behind
    }

    // ---------- invoices ----------

    public function test_a_student_sees_only_their_own_invoices(): void
    {
        $this->signIn('student1');
        $ids = collect($this->getJson('/api/invoices')->assertOk()->json('invoices'))->pluck('id')->sort()->values()->all();
        $this->assertSame([1, 2, 5], $ids);

        $pending = $this->getJson('/api/invoices?status=pending')->assertOk()->json('invoices');
        $this->assertCount(1, $pending);
        $this->getJson('/api/invoices?status=nonsense')->assertStatus(422);
    }

    public function test_an_accountant_sees_every_invoice(): void
    {
        $this->signIn('accountant');
        $this->getJson('/api/invoices')->assertOk()->assertJsonCount(5, 'invoices');
    }

    public function test_each_invoice_shows_the_status_of_its_latest_refund_request(): void
    {
        $this->signIn('student1');
        $byId = collect($this->getJson('/api/invoices')->assertOk()->json('invoices'))->keyBy('id');

        $this->assertSame('pending', $byId[5]['refundStatus']); // Sara asked for a refund on invoice 5
        $this->assertNull($byId[1]['refundStatus']);
        $this->assertNull($byId[2]['refundStatus']);
    }
    
    public function test_an_instructor_cannot_read_invoices(): void
    {
        $this->signIn('instructor1');
        $this->getJson('/api/invoices')->assertForbidden();
    }

    public function test_paying_a_pending_invoice_unlocks_the_course_once(): void
    {
        $this->signIn('student1');
        $this->postJson('/api/invoices/2/pay')->assertOk()
            ->assertJsonPath('message', 'Payment successful')
            ->assertJsonPath('invoice.status', 'paid');

        $this->assertDatabaseHas('enrollments', ['student_id' => 3, 'course_id' => 1]);
        $this->assertDatabaseHas('payments', ['invoice_id' => 2, 'amount' => 49.99]);
        $this->postJson('/api/invoices/2/pay')->assertStatus(422); // no double payment
    }

    public function test_nobody_can_pay_another_students_invoice(): void
    {
        $this->signIn('student2');
        $this->postJson('/api/invoices/2/pay')->assertNotFound();
        $this->assertDatabaseHas('invoices', ['id' => 2, 'status' => 'pending']);
    }

    // ---------- owned courses ----------

    public function test_a_student_sees_the_ids_of_the_courses_they_own(): void
    {
        $this->signIn('student1');
        $this->getJson('/api/enrollments')->assertOk()->assertExactJson(['courseIds' => [3, 7]]);
    }

    public function test_a_new_purchase_shows_up_in_the_owned_courses(): void
    {
        $this->signIn('student2');
        $this->postJson('/api/cart', ['courseId' => 9])->assertCreated();
        $this->postJson('/api/checkout', ['pay' => true])->assertCreated();

        $this->getJson('/api/enrollments')->assertExactJson(['courseIds' => [4, 8, 9]]);
    }

    public function test_only_students_have_owned_courses(): void
    {
        $this->getJson('/api/enrollments')->assertUnauthorized();
        $this->signIn('instructor1');
        $this->getJson('/api/enrollments')->assertForbidden();
    }

    // ---------- payments ----------

    public function test_payment_history_lists_only_my_payments_with_a_total(): void
    {
        $this->signIn('student1');
        $this->getJson('/api/payments')->assertOk()
            ->assertJsonCount(2, 'payments') // invoices 1 and 5
            ->assertJsonPath('total', 109.98); // 69.99 + 39.99
    }
}