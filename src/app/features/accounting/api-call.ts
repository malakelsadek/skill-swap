import { Observable, firstValueFrom } from 'rxjs';
import { serverMessage } from '../../core/services/auth.service';

/**
 * Runs one API request. Returns null on success, or the server's message to show on the page.
 * (The interceptor already shows the server's success messages and the 401/403/404 errors.)
 */
export async function call<T>(request: Observable<T>, done?: (body: T) => void): Promise<string | null> {
  try {
    const body = await firstValueFrom(request);
    done?.(body);
    return null;
  } catch (error) {
    return serverMessage(error);
  }
}

/** Saves an object as a .json file in the browser (used by the salary and payout reports). */
export function downloadJson(data: unknown, filename: string): void {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
