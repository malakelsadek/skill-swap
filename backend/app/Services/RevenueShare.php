<?php

namespace App\Services;

/** The instructor's cut of a course sale. One place, so earnings (Member 2) and payouts (Member 4) always agree. */
class RevenueShare
{
    public const RATE = 0.7;

    public static function of(float $price): float
    {
        return round($price * self::RATE, 2);
    }
}