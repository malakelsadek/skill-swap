<!DOCTYPE html>
<html>
<body style="font-family: Arial, sans-serif; color: #222;">
    <h2>Welcome to SkillSwap, {{ $student->name }}!</h2>
    <p>Your monthly subscription is now active.</p>
    <ul>
        <li>Amount paid: ${{ number_format($amount, 2) }}</li>
        <li>Started: {{ $subscription->starts_at->format('j M Y') }}</li>
        <li>Valid until: {{ $subscription->ends_at->format('j M Y') }}</li>
    </ul>
    <p>Thank you for learning with us.</p>
</body>
</html>