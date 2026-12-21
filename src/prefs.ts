import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';
import { ExtensionPreferences } from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';
import {
  moveAccount,
  parseAccountsJson,
  serializeAccountsJson,
  toggleAccountEnabled,
} from './core/cache.js';
import { getProvider, listProviders } from './core/providers/registry.js';
import type { AccountConfig } from './core/types.js';
import {
  deleteCredentials,
  lookupCredentials,
  storeCredentials,
} from './gnome/keyring.js';

function generateAccountId(): string {
  return `acc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export default class ApiMoneyPreferences extends ExtensionPreferences {
  override fillPreferencesWindow(window: any): void {
    const settings = this.getSettings();
    window.set_default_size(680, 660);

    const accountsPage = new Adw.PreferencesPage({
      title: 'Accounts',
      icon_name: 'wallet-symbolic',
    });
    const widgetPage = new Adw.PreferencesPage({
      title: 'Widget',
      icon_name: 'preferences-desktop-appearance-symbolic',
    });
    const generalPage = new Adw.PreferencesPage({
      title: 'Topbar & Sync',
      icon_name: 'preferences-system-symbolic',
    });

    window.add(accountsPage);
    window.add(widgetPage);
    window.add(generalPage);

    // ------------------------------------------------------------------
    // Page 1: Accounts
    // ------------------------------------------------------------------
    const accountsGroup = new Adw.PreferencesGroup({
      title: 'API Accounts',
      description:
        'Credentials are stored securely in GNOME Keyring. You can add multiple accounts per provider.',
    });
    accountsPage.add(accountsGroup);

    const addBtn = new Gtk.Button({
      label: 'Add Account',
      valign: Gtk.Align.CENTER,
      css_classes: ['suggested-action'],
    });
    accountsGroup.set_header_suffix(addBtn);

    let accountRows: any[] = [];
    let pinnedCombo: any = null;
    let pinnedAccountIds: string[] = [''];

    const rebuildAccountsList = () => {
      for (const row of accountRows) {
        accountsGroup.remove(row);
      }
      accountRows = [];

      const accounts = parseAccountsJson(settings.get_string('accounts-json'));
      if (accounts.length === 0) {
        const emptyRow = new Adw.ActionRow({
          title: 'No accounts configured',
          subtitle: 'Click "Add Account" to connect OpenRouter or DataForSEO.',
        });
        accountsGroup.add(emptyRow);
        accountRows.push(emptyRow);
      } else {
        for (let i = 0; i < accounts.length; i++) {
          const account = accounts[i]!;
          const provider = getProvider(account.providerId);
          const subtitleParts = [provider?.displayName ?? account.providerId];
          if (account.warningThresholdUsd !== null) {
            subtitleParts.push(`Warn ≤ $${account.warningThresholdUsd}`);
          }
          if (account.criticalThresholdUsd !== null) {
            subtitleParts.push(`Crit ≤ $${account.criticalThresholdUsd}`);
          }

          const row = new Adw.ActionRow({
            title: account.label,
            subtitle: subtitleParts.join(' · '),
          });

          const moveUpBtn = new Gtk.Button({
            icon_name: 'go-up-symbolic',
            valign: Gtk.Align.CENTER,
            css_classes: ['flat'],
            tooltip_text: 'Move up',
            sensitive: i > 0,
          });
          moveUpBtn.connect('clicked', () => {
            const current = parseAccountsJson(
              settings.get_string('accounts-json'),
            );
            const reordered = moveAccount(current, account.id, 'up');
            settings.set_string(
              'accounts-json',
              serializeAccountsJson(reordered),
            );
            rebuildAccountsList();
          });

          const moveDownBtn = new Gtk.Button({
            icon_name: 'go-down-symbolic',
            valign: Gtk.Align.CENTER,
            css_classes: ['flat'],
            tooltip_text: 'Move down',
            sensitive: i < accounts.length - 1,
          });
          moveDownBtn.connect('clicked', () => {
            const current = parseAccountsJson(
              settings.get_string('accounts-json'),
            );
            const reordered = moveAccount(current, account.id, 'down');
            settings.set_string(
              'accounts-json',
              serializeAccountsJson(reordered),
            );
            rebuildAccountsList();
          });

          const editBtn = new Gtk.Button({
            icon_name: 'document-edit-symbolic',
            valign: Gtk.Align.CENTER,
            css_classes: ['flat'],
            tooltip_text: 'Edit account',
          });
          editBtn.connect('clicked', () => {
            void this._openAccountDialog(
              window,
              settings,
              account,
              rebuildAccountsList,
            );
          });

          const deleteBtn = new Gtk.Button({
            icon_name: 'user-trash-symbolic',
            valign: Gtk.Align.CENTER,
            css_classes: ['flat', 'destructive-action'],
            tooltip_text: 'Remove account',
          });
          deleteBtn.connect('clicked', () => {
            const next = parseAccountsJson(
              settings.get_string('accounts-json'),
            ).filter((a) => a.id !== account.id);
            settings.set_string('accounts-json', serializeAccountsJson(next));
            if (settings.get_string('pinned-account-id') === account.id) {
              settings.set_string('pinned-account-id', '');
            }
            void deleteCredentials(account.id).catch((err) =>
              console.error('[API Money] Failed to delete keyring entry:', err),
            );
            rebuildAccountsList();
          });

          const enableSwitch = new Gtk.Switch({
            active: account.enabled,
            valign: Gtk.Align.CENTER,
            tooltip_text: 'Show or hide this account without removing it',
          });
          enableSwitch.connect('notify::active', () => {
            const current = parseAccountsJson(
              settings.get_string('accounts-json'),
            );
            const updated = toggleAccountEnabled(
              current,
              account.id,
              enableSwitch.active as boolean,
            );
            settings.set_string(
              'accounts-json',
              serializeAccountsJson(updated),
            );
          });

          row.add_suffix(enableSwitch);
          row.add_suffix(moveUpBtn);
          row.add_suffix(moveDownBtn);
          row.add_suffix(editBtn);
          row.add_suffix(deleteBtn);
          accountsGroup.add(row);
          accountRows.push(row);
        }
      }

      if (pinnedCombo) {
        this._refreshPinnedCombo(settings, pinnedCombo, (ids) => {
          pinnedAccountIds = ids;
        });
      }
    };

    addBtn.connect('clicked', () => {
      void this._openAccountDialog(window, settings, null, rebuildAccountsList);
    });

    // ------------------------------------------------------------------
    // Page 2: Desktop Widget Appearance & Behavior
    // ------------------------------------------------------------------
    const widgetToggleGroup = new Adw.PreferencesGroup({
      title: 'Desktop Widget',
      description:
        'Pin a live balance widget directly onto your desktop wallpaper. Right-click the widget anytime for quick actions.',
    });
    widgetPage.add(widgetToggleGroup);

    const widgetSwitch = new Adw.SwitchRow({
      title: 'Show Desktop Widget',
      subtitle: 'Display the widget on your desktop across all workspaces',
    });
    settings.bind(
      'show-desktop-widget',
      widgetSwitch,
      'active',
      Gio.SettingsBindFlags.DEFAULT,
    );
    widgetToggleGroup.add(widgetSwitch);

    const widgetLookGroup = new Adw.PreferencesGroup({
      title: 'Appearance',
    });
    widgetPage.add(widgetLookGroup);

    const scaleSpin = new Adw.SpinRow({
      title: 'Widget Size (%)',
      subtitle: 'Scale icons, text, padding, and width proportionally',
      adjustment: new Gtk.Adjustment({
        lower: 75,
        upper: 200,
        step_increment: 5,
        page_increment: 25,
      }),
    });
    settings.bind(
      'widget-scale',
      scaleSpin,
      'value',
      Gio.SettingsBindFlags.DEFAULT,
    );
    widgetLookGroup.add(scaleSpin);

    const framelessSwitch = new Adw.SwitchRow({
      title: 'Frameless Mode',
      subtitle: 'Hide card background, border, and drop shadow for a minimal look',
    });
    settings.bind(
      'widget-frameless',
      framelessSwitch,
      'active',
      Gio.SettingsBindFlags.DEFAULT,
    );
    widgetLookGroup.add(framelessSwitch);

    const showHeaderSwitch = new Adw.SwitchRow({
      title: 'Show Header Bar',
      subtitle: 'Show "API Money" title and Refresh / Lock / Settings icons',
    });
    settings.bind(
      'widget-show-header',
      showHeaderSwitch,
      'active',
      Gio.SettingsBindFlags.DEFAULT,
    );
    widgetLookGroup.add(showHeaderSwitch);

    const opacitySpin = new Adw.SpinRow({
      title: 'Background Opacity (%)',
      subtitle: 'Applies when Frameless Mode is off',
      adjustment: new Gtk.Adjustment({
        lower: 0,
        upper: 100,
        step_increment: 5,
        page_increment: 10,
      }),
    });
    settings.bind(
      'widget-opacity',
      opacitySpin,
      'value',
      Gio.SettingsBindFlags.DEFAULT,
    );
    settings.bind(
      'widget-frameless',
      opacitySpin,
      'sensitive',
      Gio.SettingsBindFlags.INVERT_BOOLEAN | Gio.SettingsBindFlags.GET,
    );
    widgetLookGroup.add(opacitySpin);

    const radiusSpin = new Adw.SpinRow({
      title: 'Corner Radius (px)',
      adjustment: new Gtk.Adjustment({
        lower: 0,
        upper: 28,
        step_increment: 2,
        page_increment: 4,
      }),
    });
    settings.bind(
      'widget-border-radius',
      radiusSpin,
      'value',
      Gio.SettingsBindFlags.DEFAULT,
    );
    settings.bind(
      'widget-frameless',
      radiusSpin,
      'sensitive',
      Gio.SettingsBindFlags.INVERT_BOOLEAN | Gio.SettingsBindFlags.GET,
    );
    widgetLookGroup.add(radiusSpin);

    const widgetPosGroup = new Adw.PreferencesGroup({
      title: 'Position',
      description: 'Drag the widget freely anywhere on your monitors when unlocked.',
    });
    widgetPage.add(widgetPosGroup);

    const lockSwitch = new Adw.SwitchRow({
      title: 'Lock Position',
      subtitle: 'Prevent accidental dragging with the mouse',
    });
    settings.bind(
      'widget-locked',
      lockSwitch,
      'active',
      Gio.SettingsBindFlags.DEFAULT,
    );
    widgetPosGroup.add(lockSwitch);

    const resetPosRow = new Adw.ActionRow({
      title: 'Reset Position',
      subtitle: 'Move widget back to top-left corner of primary monitor',
    });
    const resetPosBtn = new Gtk.Button({
      label: 'Reset',
      valign: Gtk.Align.CENTER,
    });
    resetPosBtn.connect('clicked', () => {
      settings.set_int('widget-x', 40);
      settings.set_int('widget-y', 80);
    });
    resetPosRow.add_suffix(resetPosBtn);
    widgetPosGroup.add(resetPosRow);

    // ------------------------------------------------------------------
    // Page 3: Topbar & Sync
    // ------------------------------------------------------------------
    const topbarGroup = new Adw.PreferencesGroup({
      title: 'Topbar Dropdown',
    });
    generalPage.add(topbarGroup);

    const topbarSwitch = new Adw.SwitchRow({
      title: 'Show Topbar Dropdown',
      subtitle: 'Show balance indicator and dropdown menu in the GNOME top bar',
    });
    settings.bind(
      'show-topbar',
      topbarSwitch,
      'active',
      Gio.SettingsBindFlags.DEFAULT,
    );
    topbarGroup.add(topbarSwitch);

    pinnedCombo = new Adw.ComboRow({
      title: 'Pinned Topbar Account',
      subtitle: 'Show this account balance directly on the top bar',
    });
    pinnedCombo.connect('notify::selected', () => {
      const idx = pinnedCombo.selected as number;
      const selectedId = pinnedAccountIds[idx] ?? '';
      if (settings.get_string('pinned-account-id') !== selectedId) {
        settings.set_string('pinned-account-id', selectedId);
      }
    });
    topbarGroup.add(pinnedCombo);

    const compactSwitch = new Adw.SwitchRow({
      title: 'Compact Whole Dollars in Topbar',
      subtitle: 'Display $69 instead of $69.42 on the panel',
    });
    settings.bind(
      'topbar-compact-decimals',
      compactSwitch,
      'active',
      Gio.SettingsBindFlags.DEFAULT,
    );
    topbarGroup.add(compactSwitch);

    const syncGroup = new Adw.PreferencesGroup({
      title: 'Refresh & Alerts',
    });
    generalPage.add(syncGroup);

    const autoRefreshSwitch = new Adw.SwitchRow({
      title: 'Auto-refresh in Background',
      subtitle: 'Disable to refresh balances only manually via "Refresh now"',
    });
    settings.bind(
      'auto-refresh-enabled',
      autoRefreshSwitch,
      'active',
      Gio.SettingsBindFlags.DEFAULT,
    );
    syncGroup.add(autoRefreshSwitch);

    const intervalSpin = new Adw.SpinRow({
      title: 'Refresh Interval (minutes)',
      adjustment: new Gtk.Adjustment({
        lower: 1,
        upper: 1440,
        step_increment: 5,
        page_increment: 15,
      }),
    });
    settings.bind(
      'refresh-interval-minutes',
      intervalSpin,
      'value',
      Gio.SettingsBindFlags.DEFAULT,
    );
    settings.bind(
      'auto-refresh-enabled',
      intervalSpin,
      'sensitive',
      Gio.SettingsBindFlags.GET,
    );
    syncGroup.add(intervalSpin);

    const notifSwitch = new Adw.SwitchRow({
      title: 'Low Balance Notifications',
      subtitle:
        'Send a desktop notification when an account drops below its threshold',
    });
    settings.bind(
      'low-balance-notifications',
      notifSwitch,
      'active',
      Gio.SettingsBindFlags.DEFAULT,
    );
    syncGroup.add(notifSwitch);

    rebuildAccountsList();
  }

  private _refreshPinnedCombo(
    settings: any,
    combo: any,
    setIds: (ids: string[]) => void,
  ): void {
    const accounts = parseAccountsJson(settings.get_string('accounts-json'));
    const labels = ['Icon only (no pinned amount)'];
    const ids = [''];
    for (const acc of accounts) {
      labels.push(acc.label);
      ids.push(acc.id);
    }
    setIds(ids);

    const model = Gtk.StringList.new(labels);
    combo.model = model;

    const currentId = settings.get_string('pinned-account-id') as string;
    const foundIdx = ids.indexOf(currentId);
    combo.selected = foundIdx >= 0 ? foundIdx : 0;
  }

  private async _openAccountDialog(
    parentWindow: any,
    settings: any,
    existing: AccountConfig | null,
    onSaved: () => void,
  ): Promise<void> {
    const providers = listProviders();
    const existingCreds = existing
      ? (await lookupCredentials(existing.id).catch(() => null)) ?? {}
      : {};

    const dialog = new Adw.Window({
      title: existing ? `Edit ${existing.label}` : 'Add API Account',
      transient_for: parentWindow,
      modal: true,
      default_width: 460,
      default_height: 460,
    });

    const toolbarView = new Adw.ToolbarView();
    const headerBar = new Adw.HeaderBar();
    toolbarView.add_top_bar(headerBar);

    const saveBtn = new Gtk.Button({
      label: 'Save',
      css_classes: ['suggested-action'],
    });
    headerBar.pack_end(saveBtn);

    const page = new Adw.PreferencesPage();
    const formGroup = new Adw.PreferencesGroup();
    page.add(formGroup);

    const providerCombo = new Adw.ComboRow({
      title: 'Provider',
      model: Gtk.StringList.new(providers.map((p) => p.displayName)),
      sensitive: existing === null,
    });
    const initialProviderIdx = existing
      ? Math.max(
          0,
          providers.findIndex((p) => p.id === existing.providerId),
        )
      : 0;
    providerCombo.selected = initialProviderIdx;
    formGroup.add(providerCombo);

    const labelEntry = new Adw.EntryRow({
      title: 'Display Label',
      text: existing?.label ?? providers[initialProviderIdx]?.displayName ?? '',
    });
    formGroup.add(labelEntry);

    const credsGroup = new Adw.PreferencesGroup({
      title: 'Credentials (GNOME Keyring)',
    });
    page.add(credsGroup);

    let credRows: Array<{ key: string; row: any }> = [];
    const rebuildCredFields = () => {
      for (const item of credRows) {
        credsGroup.remove(item.row);
      }
      credRows = [];

      const provider = providers[providerCombo.selected as number];
      if (!provider) return;
      credsGroup.description = provider.credentialHint;

      if (!existing) {
        labelEntry.text = provider.displayName;
      }

      for (const field of provider.credentialFields) {
        const row = field.secret
          ? new Adw.PasswordEntryRow({
              title: field.label,
              text: existingCreds[field.key] ?? '',
            })
          : new Adw.EntryRow({
              title: field.label,
              text: existingCreds[field.key] ?? '',
            });
        credsGroup.add(row);
        credRows.push({ key: field.key, row });
      }
    };

    providerCombo.connect('notify::selected', rebuildCredFields);
    rebuildCredFields();

    const alertGroup = new Adw.PreferencesGroup({
      title: 'Low Balance Thresholds (USD)',
      description: 'Set to 0 to disable a threshold.',
    });
    page.add(alertGroup);

    const warnSpin = new Adw.SpinRow({
      title: 'Warning Threshold ($)',
      digits: 2,
      adjustment: new Gtk.Adjustment({
        value: existing?.warningThresholdUsd ?? 10,
        lower: 0,
        upper: 100000,
        step_increment: 1,
        page_increment: 10,
      }),
    });
    alertGroup.add(warnSpin);

    const critSpin = new Adw.SpinRow({
      title: 'Critical Threshold ($)',
      digits: 2,
      adjustment: new Gtk.Adjustment({
        value: existing?.criticalThresholdUsd ?? 2,
        lower: 0,
        upper: 100000,
        step_increment: 1,
        page_increment: 5,
      }),
    });
    alertGroup.add(critSpin);

    const errorBanner = new Gtk.Label({
      visible: false,
      wrap: true,
      css_classes: ['error'],
      margin_top: 8,
      margin_bottom: 8,
    });

    const contentBox = new Gtk.Box({
      orientation: Gtk.Orientation.VERTICAL,
    });
    contentBox.append(errorBanner);
    contentBox.append(page);
    toolbarView.set_content(contentBox);
    dialog.set_content(toolbarView);

    saveBtn.connect('clicked', () => {
      const provider = providers[providerCombo.selected as number];
      if (!provider) return;

      const label = (labelEntry.text as string).trim() || provider.displayName;
      const credentials: Record<string, string> = {};
      for (const { key, row } of credRows) {
        const val = (row.text as string).trim();
        if (!val) {
          errorBanner.label = `Please fill in all credential fields for ${provider.displayName}.`;
          errorBanner.visible = true;
          return;
        }
        credentials[key] = val;
      }

      const warnVal = warnSpin.value as number;
      const critVal = critSpin.value as number;
      const accountId = existing?.id ?? generateAccountId();

      const nextAccount: AccountConfig = {
        id: accountId,
        providerId: provider.id,
        label,
        enabled: existing?.enabled ?? true,
        warningThresholdUsd: warnVal > 0 ? warnVal : null,
        criticalThresholdUsd: critVal > 0 ? critVal : null,
      };

      saveBtn.sensitive = false;
      void storeCredentials(accountId, label, credentials)
        .then(() => {
          const accounts = parseAccountsJson(
            settings.get_string('accounts-json'),
          );
          const idx = accounts.findIndex((a) => a.id === accountId);
          if (idx >= 0) {
            accounts[idx] = nextAccount;
          } else {
            accounts.push(nextAccount);
          }
          settings.set_string('accounts-json', serializeAccountsJson(accounts));
          dialog.close();
          onSaved();
        })
        .catch((err) => {
          saveBtn.sensitive = true;
          errorBanner.label = `Keyring error: ${err instanceof Error ? err.message : String(err)}`;
          errorBanner.visible = true;
        });
    });

    dialog.present();
  }
}
