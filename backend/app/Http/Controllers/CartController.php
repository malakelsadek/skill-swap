<?php

namespace App\Http\Controllers;

use App\Models\Course;
use App\Models\Enrollment;
use App\Services\Cart;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** The student's cart (server session). Students only: the route group checks the role. */
class CartController extends Controller
{
    public function show(Cart $cart): JsonResponse
    {
        return response()->json($cart->toApi());
    }

    public function add(Request $request, Cart $cart): JsonResponse
    {
        $data = $request->validate(['courseId' => 'required|integer']);
        $course = Course::findOrFail($data['courseId']); // a missing course answers 404

        abort_if(
            Enrollment::where('student_id', $request->user()->id)->where('course_id', $course->id)->exists(),
            422,
            'You already own this course',
        );
        abort_if(in_array($course->id, $cart->ids(), true), 422, 'This course is already in your cart');

        $cart->add($course->id);

        return response()->json(['message' => 'Added to your cart'] + $cart->toApi(), 201);
    }

    public function remove(int $courseId, Cart $cart): JsonResponse
    {
        $cart->remove($courseId);

        return response()->json(['message' => 'Removed from your cart'] + $cart->toApi());
    }

    public function clear(Cart $cart): JsonResponse
    {
        $cart->clear();

        return response()->json(['message' => 'Your cart is empty'] + $cart->toApi());
    }
}