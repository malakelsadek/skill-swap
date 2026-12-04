import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ChatService } from './chat.service';

describe('ChatService', () => {
  let chat: ChatService;
  let server: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    chat = TestBed.inject(ChatService);
    server = TestBed.inject(HttpTestingController);
  });

  it('ignores empty messages', async () => {
    await chat.send('   ');
    server.expectNone('/api/chat');
    expect(chat.messages()).toEqual([]);
  });

  it('sends the history to our server, without any key, and stores the reply in sessionStorage', async () => {
    const done = chat.send('I want to code');
    const call = server.expectOne('/api/chat');
    expect(call.request.body).toEqual({ messages: [{ role: 'user', content: 'I want to code' }] });
    expect(call.request.headers.has('Authorization')).toBe(false);
    call.flush({ reply: 'Try Angular from Scratch.' });
    await done;
    expect(chat.messages().map((m) => m.content)).toEqual(['I want to code', 'Try Angular from Scratch.']);
    expect(JSON.parse(sessionStorage.getItem('sw_chat')!).length).toBe(2);
  });

  it('shows the server message when the assistant is unavailable, and recovers', async () => {
    const done = chat.send('hi');
    server
      .expectOne('/api/chat')
      .flush({ message: 'Assistant unavailable right now' }, { status: 503, statusText: 'Unavailable' });
    await done;
    expect(chat.error()).toBe('Assistant unavailable right now');
    expect(chat.loading()).toBe(false);
  });

  it('clear() empties the history', async () => {
    const done = chat.send('hi');
    server.expectOne('/api/chat').flush({ reply: 'ok' });
    await done;
    chat.clear();
    expect(chat.messages()).toEqual([]);
    expect(sessionStorage.getItem('sw_chat')).toBeNull();
  });
});
