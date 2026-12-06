<?php

namespace App\Http\Controllers;

use App\Services\Billing;
use App\Services\Cart;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Turns the cart into an invoice. The request carries no prices or totals: the server reads them from the courses table. */
class CheckoutController extends Controller
{
    /** `pay: true` = Pay Now (invoice is created and paid), otherwise Pay Later (invoice stays pending). */
    public function store(Request $request, Cart $cart, Billing $billing): JsonResponse
    {
        $data = $request->validate(['pay' => 'sometimes|boolean']);
        $pay = (bool) ($data['pay'] ?? false);

        $courses = $cart->courses();
        abort_if($courses->isEmpty(), 422, 'Your cart is empty');

        // One transaction: if paying fails, the invoice is not left behind.
        $invoice = DB::transaction(function () use ($request, $billing, $courses, $pay) {
            $invoice = $billing->createCourseInvoice($request->user(), $courses);

            return $pay ? $billing->pay($invoice) : $invoice;
        });
        $cart->clear();

        return response()->json([
            'message' => $pay ? 'Payment successful' : 'Invoice created. You can pay it later from your invoices.',
            'invoice' => Billing::toApi($invoice),
        ], 201);
    }
}