<?php

namespace App\Services;

use App\Mail\SubscriptionConfirmation;
use App\Models\Enrollment;
use App\Models\Invoice;
use App\Models\InvoiceItem;
use App\Models\Payment;
use App\Models\Subscription;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

/**
 * Invoices and payments. Every price and total is worked out here on the server, from the courses table.
 * The payment is a mock: "paying" only records it, no real money moves.
 */
class Billing
{
    /** Monthly plan price. It lives on the server so the browser can never choose it. */
    public const SUBSCRIPTION_PRICE = 19.99;

    /** A PENDING invoice for the given courses. Nothing is paid and nobody is enrolled yet. */
    public function createCourseInvoice(User $student, Collection $courses): Invoice
    {
        $ids = $courses->pluck('id');
        $owned = Enrollment::where('student_id', $student->id)->whereIn('course_id', $ids)->pluck('course_id');
        $pending = InvoiceItem::whereIn('course_id', $ids)
            ->whereIn('invoice_id', Invoice::where('student_id', $student->id)->where('status', 'pending')->select('id'))
            ->pluck('course_id');

        foreach ($courses as $course) {
            abort_if($owned->contains($course->id), 422, "You already own \"{$course->title}\"");
            abort_if($pending->contains($course->id), 422, "\"{$course->title}\" is already on a pending invoice. Pay it from your invoices.");
        }

        return DB::transaction(function () use ($student, $courses) {
            $invoice = Invoice::create([
                'student_id' => $student->id,
                'total' => $courses->sum(fn ($course) => (int) round($course->price * 100)) / 100, // cents: no rounding errors
                'status' => 'pending',
                'type' => 'course',
                'date' => now(),
            ]);
            foreach ($courses as $course) {
                $invoice->items()->create(['course_id' => $course->id, 'price' => $course->price]);
            }

            return $invoice->load('items');
        });
    }

    /** A PENDING subscription invoice at the server's price. No items: a subscription is not tied to one course. */
    public function createSubscriptionInvoice(User $student): Invoice
    {
        abort_if($this->activeSubscription($student) !== null, 422, 'You already have an active subscription');
        abort_if(
            Invoice::where('student_id', $student->id)->where('type', 'subscription')->where('status', 'pending')->exists(),
            422,
            'You already have a pending subscription invoice. Pay it from your invoices.',
        );

        return Invoice::create([
            'student_id' => $student->id,
            'total' => self::SUBSCRIPTION_PRICE,
            'status' => 'pending',
            'type' => 'subscription',
            'date' => now(),
        ])->load('items');
    }

    /** The subscription that is running right now, or null. */
    public function activeSubscription(User $student): ?Subscription
    {
        return Subscription::where('student_id', $student->id)->where('ends_at', '>', now())->orderByDesc('ends_at')->first();
    }

    /** Mark payment: pending -> paid. Records the payment and unlocks the courses (or starts the subscription), all or nothing. */
    public function pay(Invoice $invoice): Invoice
    {
        return DB::transaction(function () use ($invoice) {
            $invoice = Invoice::with('items')->lockForUpdate()->findOrFail($invoice->id); // locked: a double click cannot pay twice
            abort_unless($invoice->status === 'pending', 422, 'This invoice is not waiting for payment');

            $now = now();

            if ($invoice->type === 'subscription') {
                abort_if(
                    Subscription::where('student_id', $invoice->student_id)->where('ends_at', '>', $now)->exists(),
                    422,
                    'You already have an active subscription',
                );
                Payment::create(['invoice_id' => $invoice->id, 'student_id' => $invoice->student_id, 'amount' => $invoice->total, 'date' => $now]);
                $subscription = Subscription::create([
                    'student_id' => $invoice->student_id,
                    'invoice_id' => $invoice->id,
                    'starts_at' => $now,
                    'ends_at' => $now->copy()->addMonth(),
                ]);
                $this->sendConfirmation($invoice, $subscription);
            } else {
                $courseIds = $invoice->items->pluck('course_id')->filter();
                abort_if(
                    Enrollment::where('student_id', $invoice->student_id)->whereIn('course_id', $courseIds)->exists(),
                    422,
                    'You already own a course on this invoice',
                );
                Payment::create(['invoice_id' => $invoice->id, 'student_id' => $invoice->student_id, 'amount' => $invoice->total, 'date' => $now]);
                foreach ($courseIds as $courseId) {
                    Enrollment::create(['student_id' => $invoice->student_id, 'course_id' => $courseId, 'date' => $now]);
                }
            }
            $invoice->update(['status' => 'paid']);

            return $invoice->fresh('items');
        });
    }

    /** Bonus: confirmation email. Sent only after the payment is really saved, and a mail problem never undoes the payment. */
    private function sendConfirmation(Invoice $invoice, Subscription $subscription): void
    {
        $student = User::find($invoice->student_id);
        $amount = (float) $invoice->total;

        DB::afterCommit(function () use ($student, $subscription, $amount) {
            try {
                Mail::to($student->email)->send(new SubscriptionConfirmation($student, $subscription, $amount));
            } catch (\Throwable $e) {
                Log::warning('Subscription email could not be sent: '.$e->getMessage());
            }
        });
    }
    
    /** The shape the Angular `Invoice` model expects. */
    public static function toApi(Invoice $invoice): array
    {
        $invoice->loadMissing('items');

        return [
            'id' => $invoice->id,
            'studentId' => $invoice->student_id,
            'items' => $invoice->items->map(fn ($item) => ['courseId' => $item->course_id, 'price' => $item->price])->all(),
            'total' => $invoice->total,
            'date' => $invoice->date->toIso8601String(),
            'status' => $invoice->status,
            'type' => $invoice->type,
        ];
    }
}