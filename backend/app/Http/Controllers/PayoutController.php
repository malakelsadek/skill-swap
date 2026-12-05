<?php

namespace App\Http\Controllers;

use App\Services\PayoutReport;
use Illuminate\Http\JsonResponse;

/** Instructor payouts report (JSON). Accountant and admin only. */
class PayoutController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(PayoutReport::build());
    }
}