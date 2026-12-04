<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        // Behave like the Angular app, so Sanctum gives the request a session.
        $this->withHeader('Origin', 'http://localhost:4200');
    }

    private function signup(array $extra = []): array
    {
        return $extra + [
            'username' => 'newbie', 'name' => 'New Bie', 'email' => 'new@skillswap.test', 'password' => 'Pass1234',
            'cardNumber' => '1234 5678 9012 3456', 'expiry' => '12/29',
        ];
    }

    public function test_register_creates_a_student_hashes_the_password_and_keeps_only_last_4_digits(): void
    {
        $this->postJson('/api/register', $this->signup(['role' => 'admin']))
            ->assertCreated()
            ->assertJsonPath('user.role', 'student')
            ->assertJsonPath('user.card.last4', '3456')
            ->assertJsonMissingPath('user.password');

        $user = User::firstWhere('username', 'newbie');
        $this->assertNotSame('Pass1234', $user->password);
        $this->assertStringNotContainsString('9012', json_encode($user->getAttributes()));
    }

    public function test_register_rejects_weak_password_and_duplicates(): void
    {
        User::factory()->create(['username' => 'newbie']);

        $this->postJson('/api/register', $this->signup(['password' => 'short']))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['username', 'password']);
    }

    public function test_login_sets_the_remember_cookie_only_when_asked(): void
    {
        User::factory()->create(['username' => 'sara']);

        $this->postJson('/api/login', ['username' => 'sara', 'password' => 'Pass1234', 'remember' => true])
            ->assertOk()
            ->assertPlainCookie('sw_remember', 'sara');
        $this->assertAuthenticated('web');

        $this->postJson('/api/login', ['username' => 'sara', 'password' => 'Pass1234'])
            ->assertCookieExpired('sw_remember');
    }

    public function test_wrong_password_gives_one_generic_message(): void
    {
        User::factory()->create(['username' => 'sara']);

        foreach (['sara', 'nobody'] as $username) {
            $this->postJson('/api/login', ['username' => $username, 'password' => 'wrong'])
                ->assertUnauthorized()
                ->assertJsonPath('message', 'Wrong username or password');
        }
        $this->assertGuest('web');
    }

    public function test_init_creates_cookies_and_reports_the_user(): void
    {
        $this->getJson('/api/init')->assertOk()->assertJsonPath('user', null)->assertPlainCookie('sw_last_category', 'all');

        $this->actingAs(User::factory()->create(['username' => 'sara']))
            ->getJson('/api/init')->assertJsonPath('user.username', 'sara');
    }

    public function test_logout_ends_the_login(): void
    {
        $this->actingAs(User::factory()->create(), 'web')->postJson('/api/logout')->assertOk();
        $this->assertGuest('web');
    }

    public function test_profile_needs_login_and_can_be_updated_and_deleted(): void
    {
        $this->getJson('/api/profile')->assertUnauthorized();

        $other = User::factory()->create(['email' => 'taken@skillswap.test']);
        $me = User::factory()->create();
        $this->actingAs($me, 'web');

        $this->putJson('/api/profile', ['email' => $other->email])->assertUnprocessable();
        $this->putJson('/api/profile', ['name' => 'Renamed', 'role' => 'admin', 'preferences' => ['sound' => false]])
            ->assertOk()
            ->assertJsonPath('user.name', 'Renamed')
            ->assertJsonPath('user.role', 'student')
            ->assertJsonPath('user.preferences.sound', false);

        $this->deleteJson('/api/profile', ['password' => 'wrong'])->assertUnprocessable();
        $this->deleteJson('/api/profile', ['password' => 'Pass1234'])->assertOk();
        $this->assertDatabaseMissing('users', ['id' => $me->id]);
    }

    public function test_only_the_admin_lists_users(): void
    {
        $this->actingAs(User::factory()->create(), 'web')->getJson('/api/users')->assertForbidden();
        $this->flushSession(); // the next request is a different browser
        $this->app['auth']->forgetGuards();
        $this->actingAs(User::factory()->role('admin')->create(), 'web')->getJson('/api/users')->assertOk()->assertJsonCount(2, 'users');
    }

    public function test_unknown_request_gives_a_clear_message(): void
    {
        $this->getJson('/api/nothing-here')->assertNotFound()->assertJsonPath('message', 'Request not found');
    }

    public function test_the_demo_data_seeds(): void
    {
        $this->seed();

        $this->assertDatabaseCount('users', 6);
        $this->assertDatabaseCount('courses', 9);
        $this->postJson('/api/login', ['username' => 'student1', 'password' => 'Pass1234'])->assertOk();
    }
}
