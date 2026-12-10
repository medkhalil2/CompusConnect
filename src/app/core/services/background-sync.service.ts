import { Injectable } from '@angular/core';
import { openDB, DBSchema, IDBPDatabase } from 'idb';

/** Arbitrary JSON payload for a queued mutation. */
type SyncPayload = unknown;

interface SyncOperation {
  id: string;
  type: 'create' | 'update' | 'delete';
  endpoint: string;
  data: SyncPayload;
  timestamp: number;
  retries: number;
}

interface SyncDBSchema extends DBSchema {
  syncOperations: {
    key: string;
    value: SyncOperation;
    indexes: { 'by-endpoint': string };
  };
}

@Injectable({ providedIn: 'root' })
export class BackgroundSyncService {
  private db: IDBPDatabase<SyncDBSchema> | null = null;
  private readonly DB_NAME = 'campus-connect-sync';
  private readonly STORE_NAME = 'syncOperations';
  private readonly MAX_RETRIES = 3;
  private syncInProgress = false;

  async init(): Promise<void> {
    if (this.db) return;

    this.db = await openDB<SyncDBSchema>(this.DB_NAME, 1, {
      upgrade(db) {
        const store = db.createObjectStore('syncOperations', { keyPath: 'id' });
        store.createIndex('by-endpoint', 'endpoint');
      },
    });
  }

  /** Queue an operation for background sync */
  async queueOperation(type: SyncOperation['type'], endpoint: string, data: SyncPayload): Promise<void> {
    await this.init();
    
    const operation: SyncOperation = {
      id: `${type}-${endpoint}-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      type,
      endpoint,
      data,
      timestamp: Date.now(),
      retries: 0,
    };

    await this.db!.add(this.STORE_NAME, operation);
    
    // Try to sync immediately if online
    if (navigator.onLine) {
      this.syncAll();
    }
  }

  /** Sync all queued operations */
  async syncAll(): Promise<void> {
    if (this.syncInProgress || !navigator.onLine) return;
    
    this.syncInProgress = true;
    
    try {
      await this.init();
      const operations = await this.db!.getAll(this.STORE_NAME);
      
      for (const operation of operations) {
        await this.processOperation(operation);
      }
    } finally {
      this.syncInProgress = false;
    }
  }

  /** Process a single operation */
  private async processOperation(operation: SyncOperation): Promise<void> {
    try {
      const response = await this.sendRequest(operation);
      
      if (response.ok) {
        // Remove successful operation
        await this.db!.delete(this.STORE_NAME, operation.id);
        console.info('[BackgroundSync] Operation synced:', operation.id);
      } else if (response.status === 409 || response.status === 404) {
        // Conflict or not found - remove without retry
        await this.db!.delete(this.STORE_NAME, operation.id);
        console.warn('[BackgroundSync] Operation failed permanently:', operation.id, response.status);
      } else {
        // Retryable error
        await this.retryOperation(operation);
      }
    } catch {
      // Network error - retry
      await this.retryOperation(operation);
    }
  }

  /** Send HTTP request based on operation type */
  private async sendRequest(operation: SyncOperation): Promise<Response> {
    const options: RequestInit = {
      method: this.getMethod(operation.type),
      headers: {
        'Content-Type': 'application/json',
      },
    };

    if (operation.type !== 'delete') {
      options.body = JSON.stringify(operation.data);
    }

    // Add auth token if available
    const token = localStorage.getItem('cc_tokens');
    if (token) {
      const tokens = JSON.parse(token);
      if (tokens.accessToken) {
        options.headers = {
          ...options.headers,
          'Authorization': `Bearer ${tokens.accessToken}`,
        };
      }
    }

    return fetch(operation.endpoint, options);
  }

  /** Get HTTP method for operation type */
  private getMethod(type: SyncOperation['type']): string {
    switch (type) {
      case 'create': return 'POST';
      case 'update': return 'PATCH';
      case 'delete': return 'DELETE';
      default: return 'POST';
    }
  }

  /** Retry operation with incremented counter */
  private async retryOperation(operation: SyncOperation): Promise<void> {
    if (operation.retries >= this.MAX_RETRIES) {
      console.error('[BackgroundSync] Max retries exceeded:', operation.id);
      await this.db!.delete(this.STORE_NAME, operation.id);
      return;
    }

    operation.retries++;
    await this.db!.put(this.STORE_NAME, operation);
    console.info('[BackgroundSync] Operation queued for retry:', operation.id, `(${operation.retries}/${this.MAX_RETRIES})`);
  }

  /** Get count of pending operations */
  async getPendingCount(): Promise<number> {
    await this.init();
    return this.db!.count(this.STORE_NAME);
  }

  /** Clear all pending operations */
  async clearAll(): Promise<void> {
    await this.init();
    await this.db!.clear(this.STORE_NAME);
  }

  /** Register for periodic sync (requires service worker) */
  async registerPeriodicSync(): Promise<void> {
    if (!('serviceWorker' in navigator)) return;
    // Feature-detect `periodicSync` itself: checking for `sync` instead would
    // pass on browsers that ship Background Sync but not Periodic Sync, then
    // throw on the call below.
    if (!('periodicSync' in window.ServiceWorkerRegistration.prototype)) return;

    const registration = (await navigator.serviceWorker.ready) as ServiceWorkerRegistration & {
      periodicSync?: { register(tag: string, options?: { minInterval: number }): Promise<void> };
    };

    try {
      await registration.periodicSync?.register('background-sync', {
        minInterval: 24 * 60 * 60 * 1000, // 24 hours
      });
      console.info('[BackgroundSync] Periodic sync registered');
    } catch (error) {
      console.warn('[BackgroundSync] Periodic sync registration failed:', error);
    }
  }

  /** Listen for online event to trigger sync */
  setupOnlineListener(): void {
    window.addEventListener('online', () => {
      console.info('[BackgroundSync] Online event detected, syncing...');
      this.syncAll();
    });
  }
}