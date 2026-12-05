<?php

namespace App\Http\Controllers;

use App\Models\Subscription;
use App\Services\Billing;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** The monthly plan. Students only: the route group checks the role. The price is fixed on the server. */
class SubscriptionController extends Controller
{
    /** The plan price and the student's current subscription (null when they have none running). */
    public function show(Request $request, Billing $billing): JsonResponse
    {
        $current = $billing->activeSubscription($request->user());

        return response()->json([
            'price' => Billing::SUBSCRIPTION_PRICE,
            'subscription' => $current ? $this->toApi($current) : null,
        ]);
    }

    /** `pay: true` = Pay Now (invoice is created and paid, the subscription starts), otherwise Pay Later (invoice stays pending). */
    public function store(Request $request, Billing $billing): JsonResponse
    {
        $data = $request->validate(['pay' => 'sometimes|boolean']);
        $pay = (bool) ($data['pay'] ?? false);

        $invoice = DB::transaction(function () use ($request, $billing, $pay) {
            $invoice = $billing->createSubscriptionInvoice($request->user());

            return $pay ? $billing->pay($invoice) : $invoice;
        });

        return response()->json([
            'message' => $pay ? 'You are subscribed' : 'Invoice created. You can pay it later from your invoices.',
            'invoice' => Billing::toApi($invoice),
            'subscription' => $pay ? $this->toApi($billing->activeSubscription($request->user())) : null,
        ], 201);
    }

    private function toApi(Subscription $subscription): array
    {
        return [
            'id' => $subscription->id,
            'invoiceId' => $subscription->invoice_id,
            'startsAt' => $subscription->starts_at->toIso8601String(),
            'endsAt' => $subscription->ends_at->toIso8601String(),
            'active' => $subscription->ends_at->isFuture(),
        ];
    }
}