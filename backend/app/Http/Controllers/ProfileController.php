<?php

namespace App\Http\Controllers;

use App\Rules\ProfileRules;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cookie;

/** The logged-in user's own profile. Insert is POST /register. No user id in the URL, so nobody can touch another account. */
class ProfileController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        return response()->json(['user' => $request->user()->toApi()]);
    }

    public function update(Request $request): JsonResponse
    {
        $user = $request->user();
        $user->update(ProfileRules::toColumns($request->validate(ProfileRules::update($user->id))));

        return response()->json(['message' => 'Profile saved', 'user' => $user->toApi()]);
    }

    /** Deleting also removes the user's invoices, payments and courses (database cascade), so the password is asked again. */
    public function destroy(Request $request): JsonResponse
    {
        $request->validate(['password' => ['required', 'current_password:web']]);
        $user = $request->user();

        Auth::guard('web')->logout();
        $user->delete();
        $request->session()->invalidate();
        $request->session()->regenerateToken();
        Cookie::queue(Cookie::forget('sw_remember'));

        return response()->json(['message' => 'Account deleted']);
    }
}
