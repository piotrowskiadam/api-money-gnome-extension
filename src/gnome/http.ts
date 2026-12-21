import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import Soup from 'gi://Soup?version=3.0';
import type { HttpClient, HttpRequest, HttpResponse } from '../core/types.js';

export class SoupHttpClient implements HttpClient {
  private _session: any;
  private _cancellable: any;

  constructor() {
    this._session = new Soup.Session({ timeout: 15 });
    this._cancellable = new Gio.Cancellable();
  }

  request(req: HttpRequest): Promise<HttpResponse> {
    const method = req.method ?? 'GET';
    const message = Soup.Message.new(method, req.url);
    if (!message) {
      return Promise.reject(new Error(`Invalid URL: ${req.url}`));
    }

    let contentType = 'application/json';
    if (req.headers) {
      for (const [key, value] of Object.entries(req.headers)) {
        if (key.toLowerCase() === 'content-type') {
          contentType = value;
        }
        message.request_headers.append(key, value);
      }
    }

    if (req.body !== undefined) {
      const encoded = new TextEncoder().encode(req.body);
      message.set_request_body_from_bytes(contentType, GLib.Bytes.new(encoded));
    }

    return new Promise<HttpResponse>((resolve, reject) => {
      this._session.send_and_read_async(
        message,
        GLib.PRIORITY_DEFAULT,
        this._cancellable,
        (_session: any, res: any) => {
          try {
            const bytes = this._session.send_and_read_finish(res);
            const raw = bytes ? bytes.toArray() : new Uint8Array();
            const body = new TextDecoder('utf-8').decode(raw);
            resolve({
              status: message.get_status(),
              body,
            });
          } catch (err) {
            reject(err instanceof Error ? err : new Error(String(err)));
          }
        },
      );
    });
  }

  destroy(): void {
    this._cancellable?.cancel();
    this._session?.abort();
    this._cancellable = null;
    this._session = null;
  }
}
