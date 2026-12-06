<?php

namespace Tests\Feature;

use App\Models\Invoice;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CourseTest extends TestCase
{
    use RefreshDatabase;

    private const COURSE = [
        'title' => 'New Design Course',
        'category' => 'Design',
        'price' => 15.50,
        'description' => 'A new course for design students.',
    ];

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    private function signIn(int $userId): void
    {
        $this->app['auth']->forgetGuards();
        $this->actingAs(User::findOrFail($userId), 'web');
    }

    public function test_visitors_can_search_filter_sort_and_view_courses(): void
    {
        $this->getJson('/api/courses?category=Programming&sort=priceDesc')
            ->assertOk()
            ->assertJsonPath('courses.0.id', 7)
            ->assertJsonPath('courses.1.id', 8)
            ->assertJsonPath('courses.2.id', 9)
            ->assertJsonCount(3, 'courses');
        $this->getJson('/api/courses?q=PANDAS&category=Programming')
            ->assertOk()->assertJsonCount(1, 'courses')->assertJsonPath('courses.0.id', 8);
        $this->getJson('/api/courses?q=%25')->assertOk()->assertJsonCount(0, 'courses');
        $this->getJson('/api/courses?sort=invalid')->assertUnprocessable()->assertJsonValidationErrors('sort');
        $this->getJson('/api/courses/7')->assertOk()->assertJsonPath('course.instructorName', 'Dina Instructor');
        $this->getJson('/api/courses/700')->assertNotFound();
        $this->getJson('/api/instructor/earnings')->assertUnauthorized();
        $this->postJson('/api/courses', self::COURSE)->assertUnauthorized();
    }

    public function test_instructors_can_create_update_and_delete_their_own_courses(): void
    {
        $this->signIn(5);
        $this->postJson('/api/courses', ['title' => ' ', 'price' => -10, 'category' => 'Other', 'thumbnail' => 'data:image/png;base64,AAAA'])
            ->assertUnprocessable()->assertJsonValidationErrors(['title', 'category', 'price', 'description', 'thumbnail']);
        $this->postJson('/api/courses', self::COURSE + ['instructorId' => 6])
            ->assertUnprocessable()->assertJsonValidationErrors('instructorId');
        $id = $this->postJson('/api/courses', self::COURSE)
            ->assertCreated()->assertJsonPath('course.instructorId', 5)->json('course.id');
        $this->patchJson("/api/courses/$id", ['price' => 20.25])
            ->assertOk()->assertJsonPath('course.price', 20.25);
        $this->patchJson('/api/courses/3', ['price' => 1])->assertForbidden();
        $this->deleteJson('/api/courses/3')->assertForbidden();
        $this->deleteJson("/api/courses/$id")->assertOk()->assertJsonPath('message', 'Course deleted');
        $this->getJson("/api/courses/$id")->assertNotFound();
    }

    public function test_student_cannot_manage_courses_and_admin_can_assign_an_instructor(): void
    {
        $this->signIn(3);
        $this->postJson('/api/courses', self::COURSE)->assertForbidden();
        $this->patchJson('/api/courses/7', ['price' => 1])->assertForbidden();
        $this->deleteJson('/api/courses/7')->assertForbidden();
        $this->getJson('/api/instructor/earnings')->assertForbidden();
        $this->getJson('/api/instructors')->assertForbidden();

        $this->signIn(1);
        $this->getJson('/api/instructors')->assertOk()
            ->assertExactJson(['instructors' => [
                ['id' => 5, 'name' => 'Dina Instructor'],
                ['id' => 6, 'name' => 'Karim Instructor'],
            ]]);
        $this->postJson('/api/courses', self::COURSE + ['instructorId' => 3])
            ->assertUnprocessable()->assertJsonValidationErrors('instructorId');
        $this->postJson('/api/courses', self::COURSE + ['instructorId' => 6])
            ->assertCreated()->assertJsonPath('course.instructorId', 6);
        $this->patchJson('/api/courses/3', ['price' => 8.25])->assertOk();
    }

    public function test_earnings_use_paid_course_invoice_prices_and_survive_catalog_deletion(): void
    {
        $this->signIn(5);
        $this->patchJson('/api/courses/7', ['price' => 100])->assertOk();
        $this->deleteJson('/api/courses/7')->assertOk();
        $this->getJson('/api/courses/7')->assertNotFound();
        $this->assertSoftDeleted('courses', ['id' => 7]);
        $this->getJson('/api/instructor/earnings')->assertOk()
            ->assertJsonPath('rate', 0.7)
            ->assertJsonPath('sales', 1)
            ->assertJsonPath('gross', 69.99)
            ->assertJsonPath('earned', 48.99)
            ->assertJsonPath('rows.0.invoiceId', 1)
            ->assertJsonPath('rows.0.courseTitle', 'Web Development with Angular');

        Invoice::findOrFail(5)->update(['status' => 'refunded']);
        $this->signIn(1);
        $this->getJson('/api/instructor/earnings')->assertOk()->assertJsonPath('sales', 3);
        $this->getJson('/api/payouts')->assertOk()->assertJsonPath('rows.0.earned', 48.99);
    }
}
