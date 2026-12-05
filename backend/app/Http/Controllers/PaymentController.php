<?php

namespace App\Http\Controllers;

use App\Models\Payment;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** The logged-in student's payment history, newest first. */
class PaymentController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $payments = Payment::where('student_id', $request->user()->id)->orderByDesc('date')->orderByDesc('id')->get();

        return response()->json([
            'payments' => $payments->map(fn (Payment $payment) => [
                'id' => $payment->id,
                'invoiceId' => $payment->invoice_id,
                'studentId' => $payment->student_id,
                'amount' => $payment->amount,
                'date' => $payment->date->toIso8601String(),
            ])->all(),
            'total' => $payments->sum(fn (Payment $payment) => (int) round($payment->amount * 100)) / 100, // cents: no rounding errors
        ]);
    }
}