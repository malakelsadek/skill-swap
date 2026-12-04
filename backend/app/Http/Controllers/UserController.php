<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\JsonResponse;

class UserController extends Controller
{
    /** Admin only (see routes/api.php). */
    public function index(): JsonResponse
    {
        return response()->json(['users' => User::orderBy('id')->get()->map->toApi()]);
    }
}
