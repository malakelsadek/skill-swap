<?php

namespace App\Http\Controllers;

use App\Models\Enrollment;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** The courses a student owns. Students only: the route group checks the role. */
class EnrollmentController extends Controller
{
    /** Only ids: the course pages already know the titles. Used to show "You own this course". */
    public function index(Request $request): JsonResponse
    {
        $ids = Enrollment::where('student_id', $request->user()->id)->orderBy('course_id')->pluck('course_id');

        return response()->json(['courseIds' => $ids->map(fn ($id) => (int) $id)->values()]);
    }
}