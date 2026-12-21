import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {
  computeAlertSeverity,
  shouldTriggerLowBalanceNotification,
} from '../core/alerts.js';
import {
  parseAccountsJson,
  parseBalanceCache,
  serializeBalanceCache,
} from '../core/cache.js';
import { formatMetricValue } from '../core/format.js';
import { getProvider } from '../core/providers/registry.js';
import type {
  AccountConfig,
  AccountRuntimeState,
  AlertSeverity,
  BalanceSnapshot,
} from '../core/types.js';
import { SoupHttpClient } from './http.js';
import { lookupCredentials } from './keyring.js';

export type StoreListener = () => void;

export class ApiMoneyStore {
  private _settings: any;
  private _extensionPath: string;
  private _http: SoupHttpClient;
  private _states = new Map<string, AccountRuntimeState>();
  private _lastNotifiedSeverity = new Map<string, AlertSeverity>();
  private _cache: Record<string, BalanceSnapshot> = {};
  private _listeners = new Set<StoreListener>();
  private _pollTimeoutId: number | null = null;
  private _settingsSignalIds: number[] = [];
  private _isRefreshing = false;
  private _destroyed = false;

  constructor(settings: any, extensionPath: string) {
    this._settings = settings;
    this._extensionPath = extensionPath;
    this._http = new SoupHttpClient();
    this._cache = parseBalanceCache(
      this._settings.get_string('balance-cache-json'),
    );

    this._syncAccountsFromSettings();
    this._reschedulePolling();

    this._settingsSignalIds.push(
      this._settings.connect('changed::accounts-json', () => {
        const prevIds = new Set(this._states.keys());
        this._syncAccountsFromSettings();
        this._emit();
        const hasNewAccount = Array.from(this._states.keys()).some(
          (id) => !prevIds.has(id),
        );
        if (hasNewAccount) {
          void this.refreshAll();
        }
      }),
      this._settings.connect('changed::auto-refresh-enabled', () => {
        this._reschedulePolling();
      }),
      this._settings.connect('changed::refresh-interval-minutes', () => {
        this._reschedulePolling();
      }),
      this._settings.connect('changed::pinned-account-id', () => {
        this._emit();
      }),
      this._settings.connect('changed::topbar-compact-decimals', () => {
        this._emit();
      }),
    );

    if (this.getAccounts().length > 0) {
      void this.refreshAll();
    }
  }

  get settings(): any {
    return this._settings;
  }

  get extensionPath(): string {
    return this._extensionPath;
  }

  get isRefreshing(): boolean {
    return this._isRefreshing;
  }

  subscribe(listener: StoreListener): () => void {
    this._listeners.add(listener);
    return () => {
      this._listeners.delete(listener);
    };
  }

  getAccountStates(): AccountRuntimeState[] {
    return Array.from(this._states.values()).filter((s) => s.account.enabled);
  }

  getPinnedAccountState(): AccountRuntimeState | null {
    const pinnedId = this._settings.get_string('pinned-account-id') as string;
    if (!pinnedId) return null;
    const state = this._states.get(pinnedId);
    return state && state.account.enabled ? state : null;
  }

  getLastUpdatedTimestamp(): number | null {
    let latest: number | null = null;
    for (const state of this.getAccountStates()) {
      const ts = state.snapshot?.fetchedAt ?? null;
      if (ts !== null && (latest === null || ts > latest)) {
        latest = ts;
      }
    }
    return latest;
  }

  getIconForFile(fileName: string): any {
    return Gio.icon_new_for_string(`${this._extensionPath}/icons/${fileName}`);
  }

  openBillingUrl(providerId: string): void {
    const provider = getProvider(providerId);
    if (!provider) return;
    try {
      const ctx =
        (globalThis as any).global?.create_app_launch_context?.(0, -1) ?? null;
      Gio.AppInfo.launch_default_for_uri(provider.billingUrl, ctx);
    } catch (err) {
      console.error(`[API Money] Failed to open ${provider.billingUrl}:`, err);
    }
  }

  async refreshAll(): Promise<void> {
    if (this._destroyed || this._isRefreshing) return;
    const enabledStates = this.getAccountStates();
    if (enabledStates.length === 0) return;

    this._isRefreshing = true;
    for (const state of enabledStates) {
      state.isLoading = true;
    }
    this._emit();

    await Promise.allSettled(
      enabledStates.map((state) => this._refreshSingle(state.account)),
    );

    if (this._destroyed) return;
    this._isRefreshing = false;
    this._persistCache();
    this._emit();
  }

  destroy(): void {
    this._destroyed = true;
    this._clearPolling();
    for (const id of this._settingsSignalIds) {
      this._settings.disconnect(id);
    }
    this._settingsSignalIds = [];
    this._listeners.clear();
    this._http.destroy();
  }

  private getAccounts(): AccountConfig[] {
    return parseAccountsJson(this._settings.get_string('accounts-json'));
  }

  private _syncAccountsFromSettings(): void {
    const accounts = this.getAccounts();
    const nextMap = new Map<string, AccountRuntimeState>();

    for (const account of accounts) {
      const existing = this._states.get(account.id);
      const provider = getProvider(account.providerId);
      const snapshot = existing?.snapshot ?? this._cache[account.id] ?? null;
      const severity = computeAlertSeverity(
        snapshot?.balanceUsd ?? null,
        account.warningThresholdUsd,
        account.criticalThresholdUsd,
        provider?.metricKind ?? 'balance',
      );
      nextMap.set(account.id, {
        account,
        snapshot,
        isLoading: existing?.isLoading ?? false,
        error: existing?.error ?? null,
        isStale: existing?.isStale ?? false,
        severity,
      });
    }

    this._states = nextMap;
  }

  private async _refreshSingle(account: AccountConfig): Promise<void> {
    const state = this._states.get(account.id);
    if (!state) return;

    const provider = getProvider(account.providerId);
    if (!provider) {
      state.isLoading = false;
      state.error = `Unknown provider: ${account.providerId}`;
      state.isStale = state.snapshot !== null;
      return;
    }

    try {
      const credentials = await lookupCredentials(account.id);
      if (this._destroyed) return;
      if (!credentials) {
        throw new Error('Credentials missing in Keyring');
      }

      const result = await provider.fetchBalance(credentials, this._http);
      if (this._destroyed) return;

      const snapshot: BalanceSnapshot = {
        balanceUsd: result.balanceUsd,
        fetchedAt: Date.now(),
        ...(result.unit ? { unit: result.unit } : {}),
        ...(result.note ? { note: result.note } : {}),
      };

      const nextSeverity = computeAlertSeverity(
        snapshot.balanceUsd,
        account.warningThresholdUsd,
        account.criticalThresholdUsd,
        provider.metricKind ?? 'balance',
      );

      this._maybeNotifyLowBalance(
        account,
        snapshot.balanceUsd,
        snapshot.unit ?? provider.unit ?? 'usd',
        nextSeverity,
      );

      this._cache[account.id] = snapshot;
      state.snapshot = snapshot;
      state.error = null;
      state.isStale = false;
      state.severity = nextSeverity;
    } catch (err) {
      if (this._destroyed) return;
      state.error = err instanceof Error ? err.message : String(err);
      state.isStale = state.snapshot !== null;
    } finally {
      state.isLoading = false;
    }
  }

  private _maybeNotifyLowBalance(
    account: AccountConfig,
    balanceUsd: number,
    unit: 'usd' | 'credits' | 'tokens',
    nextSeverity: AlertSeverity,
  ): void {
    const prevSeverity = this._lastNotifiedSeverity.get(account.id) ?? null;
    this._lastNotifiedSeverity.set(account.id, nextSeverity);

    if (!this._settings.get_boolean('low-balance-notifications')) {
      return;
    }

    if (shouldTriggerLowBalanceNotification(prevSeverity, nextSeverity)) {
      const title =
        nextSeverity === 'critical'
          ? `Critical API balance: ${account.label}`
          : `Low API balance: ${account.label}`;
      Main.notify(
        title,
        `Remaining balance is ${formatMetricValue(balanceUsd, unit)}.`,
      );
    }
  }

  private _persistCache(): void {
    try {
      this._settings.set_string(
        'balance-cache-json',
        serializeBalanceCache(this._cache),
      );
    } catch (err) {
      console.error('[API Money] Failed to persist balance cache:', err);
    }
  }

  private _reschedulePolling(): void {
    this._clearPolling();
    if (!this._settings.get_boolean('auto-refresh-enabled')) {
      return;
    }
    const minutes = Math.max(
      1,
      this._settings.get_int('refresh-interval-minutes') as number,
    );
    this._pollTimeoutId = GLib.timeout_add_seconds(
      GLib.PRIORITY_DEFAULT,
      minutes * 60,
      () => {
        void this.refreshAll();
        return GLib.SOURCE_CONTINUE;
      },
    );
  }

  private _clearPolling(): void {
    if (this._pollTimeoutId !== null) {
      GLib.Source.remove(this._pollTimeoutId);
      this._pollTimeoutId = null;
    }
  }

  private _emit(): void {
    for (const listener of this._listeners) {
      listener();
    }
  }
}
