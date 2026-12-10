import { Injectable, signal, computed } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class LoadingService {
  private readonly _loading = signal(false);
  private readonly _message = signal<string | null>(null);

  readonly loading = computed(() => this._loading());
  readonly message = computed(() => this._message());

  show(message?: string): void {
    this._message.set(message || null);
    this._loading.set(true);
  }

  hide(): void {
    this._loading.set(false);
    this._message.set(null);
  }

  setMessage(message: string): void {
    this._message.set(message);
  }
}