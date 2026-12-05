<?php

namespace App\Services;

use App\Models\Course;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

/**
 * The shopping cart. It lives in the server session, so it is tied to the login and disappears at logout.
 * Only course ids are stored: names and prices are always read from the courses table, so a student can never change a price.
 */
class Cart
{
    private const KEY = 'cart';

    public function __construct(private Request $request) {}

    /** @return int[] */
    public function ids(): array
    {
        return array_map('intval', $this->request->session()->get(self::KEY, []));
    }

    public function add(int $courseId): void
    {
        $this->request->session()->put(self::KEY, [...$this->ids(), $courseId]);
    }

    public function remove(int $courseId): void
    {
        $this->request->session()->put(self::KEY, array_values(array_filter($this->ids(), fn ($id) => $id !== $courseId)));
    }

    public function clear(): void
    {
        $this->request->session()->forget(self::KEY);
    }

    /** The courses in the cart, in the order they were added. A course that was deleted meanwhile is dropped. */
    public function courses(): Collection
    {
        $found = Course::whereIn('id', $this->ids())->get()->keyBy('id');
        $courses = collect($this->ids())->map(fn ($id) => $found->get($id))->filter()->values();

        $this->request->session()->put(self::KEY, $courses->pluck('id')->all()); // forget the deleted ones

        return $courses;
    }

    /** Sum in cents, so 49.99 + 39.99 is exactly 89.98. */
    public function total(Collection $courses): float
    {
        return $courses->sum(fn (Course $course) => (int) round($course->price * 100)) / 100;
    }

    /** What the Angular cart page shows. */
    public function toApi(): array
    {
        $courses = $this->courses();

        return [
            'items' => $courses->map(fn (Course $c) => [
                'id' => $c->id, 'title' => $c->title, 'category' => $c->category, 'price' => $c->price,
            ])->all(),
            'count' => $courses->count(),
            'total' => $this->total($courses),
        ];
    }
}