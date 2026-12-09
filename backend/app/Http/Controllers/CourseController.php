<?php

namespace App\Http\Controllers;

use App\Models\Course;
use App\Models\User;
use Closure;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class CourseController extends Controller
{
    private const CATEGORIES = ['Design', 'Business', 'Programming'];

    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'q' => ['nullable', 'string', 'max:255'],
            'category' => ['nullable', Rule::in(self::CATEGORIES)],
            'sort' => ['nullable', Rule::in(['title', 'priceAsc', 'priceDesc'])],
        ]);

        $courses = Course::with('instructor:id,name');
        if (!empty($filters['category'])) {
            $courses->where('category', $filters['category']);
        }
        $term = trim($filters['q'] ?? '');
        if ($term !== '') {
            $pattern = '%'.strtr(mb_strtolower($term), ['!' => '!!', '%' => '!%', '_' => '!_']).'%';
            $courses->where(function ($query) use ($pattern) {
                $query->whereRaw("LOWER(title) LIKE ? ESCAPE '!'", [$pattern])
                    ->orWhereRaw("LOWER(description) LIKE ? ESCAPE '!'", [$pattern])
                    ->orWhereRaw("LOWER(category) LIKE ? ESCAPE '!'", [$pattern]);
            });
        }
        match ($filters['sort'] ?? 'title') {
            'priceAsc' => $courses->orderBy('price'),
            'priceDesc' => $courses->orderByDesc('price'),
            default => $courses->orderBy('title'),
        };

        return response()->json(['courses' => $courses->orderBy('id')->get()->map($this->serialize(...))]);
    }

    public function show(Course $course): JsonResponse
    {
        return response()->json(['course' => $this->serialize($course)]);
    }

    public function instructors(): JsonResponse
    {
        return response()->json([
            'instructors' => User::where('role', 'instructor')->orderBy('name')->get(['id', 'name']),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $admin = $request->user()->role === 'admin';
        $input = $request->validate($this->rules() + [
            'instructorId' => $admin
                ? ['required', 'integer', Rule::exists('users', 'id')->where('role', 'instructor')]
                : ['prohibited'],
        ]);
        $instructorId = $admin ? $input['instructorId'] : $request->user()->id;
        unset($input['instructorId']);
        $course = Course::create($input + ['instructor_id' => $instructorId]);

        return response()->json(['course' => $this->serialize($course), 'message' => 'Course added'], 201);
    }

    public function update(Request $request, Course $course): JsonResponse
    {
        $this->authorizeOwner($request, $course);
        $course->update($request->validate($this->rules(partial: true) + ['instructorId' => ['prohibited']]));

        return response()->json(['course' => $this->serialize($course), 'message' => 'Course updated']);
    }

    public function destroy(Request $request, Course $course): JsonResponse
    {
        $this->authorizeOwner($request, $course);
        $course->delete();

        return response()->json(['message' => 'Course deleted']);
    }

    private function authorizeOwner(Request $request, Course $course): void
    {
        $user = $request->user();
        abort_unless($user->role === 'admin' || $course->instructor_id === $user->id, 403, 'You can only manage your own courses.');
    }

    private function rules(bool $partial = false): array
    {
        $required = $partial ? ['sometimes', 'required'] : ['required'];

        return [
            'title' => [...$required, 'string', 'max:255'],
            'category' => [...$required, Rule::in(self::CATEGORIES)],
            'price' => [...$required, 'numeric', 'decimal:0,2', 'between:0,999999.99'],
            'description' => [...$required, 'string', 'max:10000'],
            'thumbnail' => ['bail', 'nullable', 'string', 'max:2800000', function (string $attribute, string $value, Closure $fail) {
                if (!preg_match('~\Adata:(image/(?:png|jpeg|gif|webp));base64,~', $value, $matches)) {
                    $fail('Choose a PNG, JPEG, GIF, or WebP thumbnail.');
                    return;
                }

                $bytes = base64_decode(substr($value, strlen($matches[0])), true);
                $image = $bytes === false ? false : @getimagesizefromstring($bytes);
                if (!$image || $image['mime'] !== $matches[1] || strlen($bytes) > 2 * 1024 * 1024) {
                    $fail('Choose a valid thumbnail of 2 MB or less.');
                }
            }],
        ];
    }

    private function serialize(Course $course): array
    {
        return [
            'id' => $course->id,
            'title' => $course->title,
            'category' => $course->category,
            'price' => $course->price,
            'description' => $course->description,
            'thumbnail' => $course->thumbnail,
            'instructorId' => $course->instructor_id,
            'instructorName' => $course->instructor?->name,
        ];
    }
}
