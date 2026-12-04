<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Rules\ProfileRules;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cookie;

class AuthController extends Controller
{
    private const REMEMBER = 'sw_remember';
    private const CATEGORY = 'sw_last_category';
    private const MINUTES = 60 * 24 * 30;

    /** First call the app makes: the server initialises the cookies and reports who is logged in. */
    public function init(Request $request): JsonResponse
    {
        $user = $request->user('web');
        if ($request->cookie(self::CATEGORY) === null) {
            $this->cookie(self::CATEGORY, $user?->favorite_categories[0] ?? 'all');
        }

        return response()->json([
            'user' => $user?->toApi(),
            'rememberedUsername' => $request->cookie(self::REMEMBER, ''),
        ]);
    }

    /** Creates a student account. Does not log in (same behaviour as Milestone 1). */
    public function register(Request $request): JsonResponse
    {
        $data = $request->validate(ProfileRules::register());
        $user = User::create(ProfileRules::toColumns($data));

        return response()->json(['message' => 'Account created. You can log in now.', 'user' => $user->toApi()], 201);
    }

    public function login(Request $request): JsonResponse
    {
        $data = $request->validate(['username' => 'required|string', 'password' => 'required|string', 'remember' => 'boolean']);

        if (! Auth::guard('web')->attempt(['username' => $data['username'], 'password' => $data['password']])) {
            // One message for both cases, so nobody can probe which usernames exist.
            return response()->json(['message' => 'Wrong username or password'], 401);
        }
        $request->session()->regenerate(); // prevents session fixation

        $user = Auth::guard('web')->user();
        if ($data['remember'] ?? false) {
            $this->cookie(self::REMEMBER, $user->username);
        } else {
            Cookie::queue(Cookie::forget(self::REMEMBER));
        }

        return response()->json(['message' => 'Welcome back, '.$user->name, 'user' => $user->toApi()]);
    }

    public function logout(Request $request): JsonResponse
    {
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->json(['message' => 'Logged out']);
    }

    /** Readable by Angular (not HttpOnly) because it only holds a preference or a username. */
    private function cookie(string $name, string $value): void
    {
        Cookie::queue(cookie($name, $value, self::MINUTES, '/', null, null, false, false, 'lax'));
    }
}
