<?php

namespace App\Mail;

use App\Models\Subscription;
use App\Models\User;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/** Sent when a student's subscription starts. With MAIL_MAILER=log it is written to storage/logs/laravel.log. */
class SubscriptionConfirmation extends Mailable
{
    public function __construct(public User $student, public Subscription $subscription, public float $amount) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Your SkillSwap subscription is active');
    }

    public function content(): Content
    {
        return new Content(view: 'emails.subscription');
    }
}