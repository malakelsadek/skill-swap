<?php

namespace App\Http\Controllers;

use App\Models\Course;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

/** Course assistant. The AI key stays on the server (backend/.env) and never reaches the browser. */
class ChatController extends Controller
{
    private const PROMPT = 'You are the SkillSwap assistant. Recommend courses only from this catalog and say so if none fits. '
        ."Keep answers under 80 words.\nCatalog:\n";

    public function __invoke(Request $request): JsonResponse
    {
        // Only user/assistant turns are accepted, so the browser cannot replace the system prompt.
        $data = $request->validate([
            'messages' => ['required', 'array', 'min:1', 'max:10'],
            'messages.*.role' => ['required', 'in:user,assistant'],
            'messages.*.content' => ['required', 'string', 'max:2000'],
        ]);
        $key = config('services.chat.key');
        if (! $key) {
            return $this->unavailable();
        }

        $catalog = Course::orderBy('id')->get()
            ->map(fn (Course $c) => "- {$c->title} ({$c->category}, \${$c->price})")
            ->implode("\n");
        $messages = array_map(fn (array $m) => ['role' => $m['role'], 'content' => $m['content']], $data['messages']);

        try {
            $response = Http::withToken($key)->timeout(20)->post(config('services.chat.url'), [
                'model' => config('services.chat.model'),
                'max_tokens' => 300,
                'messages' => [['role' => 'system', 'content' => self::PROMPT.$catalog], ...$messages],
            ]);
        } catch (ConnectionException $e) {
            report($e);

            return $this->unavailable();
        }

        $reply = $response->successful() ? $response->json('choices.0.message.content') : null;
        if (! is_string($reply) || trim($reply) === '') {
            logger()->warning('Chat provider failed', ['status' => $response->status()]);

            return $this->unavailable();
        }

        // The bubbles show plain text, so drop the markdown bold markers models like to add.
        return response()->json(['reply' => trim(str_replace('**', '', $reply))]);
    }

    private function unavailable(): JsonResponse
    {
        return response()->json(['message' => 'Assistant unavailable right now'], 503);
    }
}
