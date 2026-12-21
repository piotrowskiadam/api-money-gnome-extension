import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';
import St from 'gi://St';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import { formatMetricValue, formatRelativeTime } from '../core/format.js';
import { getProvider } from '../core/providers/registry.js';
import type { AccountRuntimeState } from '../core/types.js';
import type { ApiMoneyStore } from './store.js';

export interface AccountRowOptions {
  onActivated?: () => void;
  scale?: number;
  frameless?: boolean;
}

export function createAccountRow(
  state: AccountRuntimeState,
  store: ApiMoneyStore,
  options: AccountRowOptions = {},
): any {
  const { onActivated, scale = 1, frameless = false } = options;
  const provider = getProvider(state.account.providerId);

  const rowClasses = ['api-money-row'];
  if (frameless) rowClasses.push('frameless');

  const padV = Math.round(8 * scale);
  const padH = Math.round(11 * scale);
  const rowBtn = new St.Button({
    style_class: rowClasses.join(' '),
    style: scale !== 1 ? `padding: ${padV}px ${padH}px;` : '',
    x_expand: true,
    reactive: true,
    can_focus: true,
  });

  const rowBox = new St.BoxLayout({
    style_class: 'api-money-row-box',
    style: scale !== 1 ? `spacing: ${Math.round(12 * scale)}px;` : '',
    x_expand: true,
    y_align: Clutter.ActorAlign.CENTER,
  });

  const iconFile = provider?.iconFile ?? 'api-money-symbolic.svg';
  const iconSize = Math.round(20 * scale);
  const icon = new St.Icon({
    gicon: store.getIconForFile(iconFile),
    icon_size: iconSize,
    style_class: 'api-money-row-icon',
    y_align: Clutter.ActorAlign.CENTER,
  });
  rowBox.add_child(icon);

  const infoBox = new St.BoxLayout({
    orientation: Clutter.Orientation.VERTICAL,
    x_expand: true,
    y_align: Clutter.ActorAlign.CENTER,
    style_class: 'api-money-row-info',
  });

  const labelFontSize = Math.round(13 * scale);
  const subFontSize = Math.round(10 * scale);

  infoBox.add_child(
    new St.Label({
      text: state.account.label,
      style_class: 'api-money-row-label',
      style: scale !== 1 ? `font-size: ${labelFontSize}px;` : '',
      x_align: Clutter.ActorAlign.START,
    }),
  );

  let subtext: string | null = null;
  let subClass = 'api-money-row-sublabel';
  if (state.error) {
    subtext = state.isStale ? `Cached · ${state.error}` : state.error;
    subClass = 'api-money-row-sublabel error';
  } else if (state.snapshot?.note) {
    subtext = state.snapshot.note;
  } else if (
    provider &&
    state.account.label.trim().toLowerCase() !==
      provider.displayName.toLowerCase()
  ) {
    subtext = provider.displayName;
  }

  if (subtext) {
    infoBox.add_child(
      new St.Label({
        text: subtext,
        style_class: subClass,
        style: scale !== 1 ? `font-size: ${subFontSize}px;` : '',
        x_align: Clutter.ActorAlign.START,
      }),
    );
  }

  rowBox.add_child(infoBox);

  const unit = state.snapshot?.unit ?? provider?.unit ?? 'usd';
  const amountText = state.snapshot
    ? formatMetricValue(state.snapshot.balanceUsd, unit, false)
    : state.isLoading
      ? '…'
      : '—';

  const amountClasses = ['api-money-row-amount'];
  if (state.isStale) {
    amountClasses.push('stale');
  } else if (state.severity === 'critical') {
    amountClasses.push('critical');
  } else if (state.severity === 'warning') {
    amountClasses.push('warning');
  }

  rowBox.add_child(
    new St.Label({
      text: amountText,
      style_class: amountClasses.join(' '),
      style: scale !== 1 ? `font-size: ${labelFontSize}px;` : '',
      y_align: Clutter.ActorAlign.CENTER,
      x_align: Clutter.ActorAlign.END,
    }),
  );

  rowBtn.set_child(rowBox);
  rowBtn.connect('clicked', () => {
    store.openBillingUrl(state.account.providerId);
    onActivated?.();
  });

  return rowBtn;
}

export const TopbarIndicator = GObject.registerClass(
  class TopbarIndicator extends PanelMenu.Button {
    private _store: ApiMoneyStore;
    private _openPreferences: () => void;
    private _unsubscribe: () => void;
    private _panelIcon: any;
    private _panelLabel: any;
    private _listBox: any;
    private _footerLabel: any;

    constructor(store: ApiMoneyStore, openPreferences: () => void) {
      super(0.5, 'API Money', false);
      this._store = store;
      this._openPreferences = openPreferences;

      const panelBox = new St.BoxLayout({
        style_class: 'api-money-panel-box',
        y_align: Clutter.ActorAlign.CENTER,
      });

      this._panelIcon = new St.Icon({
        gicon: this._store.getIconForFile('api-money-symbolic.svg'),
        style_class: 'system-status-icon',
        icon_size: 16,
      });
      this._panelLabel = new St.Label({
        text: '',
        style_class: 'api-money-panel-label',
        y_align: Clutter.ActorAlign.CENTER,
      });

      panelBox.add_child(this._panelIcon);
      panelBox.add_child(this._panelLabel);
      this.add_child(panelBox);

      this._buildMenu();
      this._render();
      this._unsubscribe = this._store.subscribe(() => this._render());
    }

    private _buildMenu(): void {
      const cardItem = new PopupMenu.PopupBaseMenuItem({
        reactive: false,
        can_focus: false,
      });

      const cardBox = new St.BoxLayout({
        orientation: Clutter.Orientation.VERTICAL,
        style_class: 'api-money-menu-box',
        x_expand: true,
      });

      const headerBox = new St.BoxLayout({
        style_class: 'api-money-section-header',
        x_expand: true,
      });
      headerBox.add_child(
        new St.Label({
          text: 'API Balances (Click to top up)',
          style_class: 'api-money-section-title',
        }),
      );
      headerBox.add_child(
        new St.Widget({
          style_class: 'api-money-section-line',
          x_expand: true,
          y_align: Clutter.ActorAlign.CENTER,
        }),
      );
      cardBox.add_child(headerBox);

      this._listBox = new St.BoxLayout({
        orientation: Clutter.Orientation.VERTICAL,
        style_class: 'api-money-list',
        x_expand: true,
      });
      cardBox.add_child(this._listBox);

      this._footerLabel = new St.Label({
        text: '',
        style_class: 'api-money-footer-meta',
      });
      cardBox.add_child(this._footerLabel);

      cardItem.add_child(cardBox);
      this.menu.addMenuItem(cardItem);

      this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());

      const refreshItem = new PopupMenu.PopupImageMenuItem(
        'Refresh now',
        'view-refresh-symbolic',
      );
      refreshItem.connect('activate', () => {
        void this._store.refreshAll();
      });
      this.menu.addMenuItem(refreshItem);

      const settingsItem = new PopupMenu.PopupImageMenuItem(
        'Settings',
        'preferences-system-symbolic',
      );
      settingsItem.connect('activate', () => {
        this._openPreferences();
      });
      this.menu.addMenuItem(settingsItem);
    }

    private _render(): void {
      this._renderPanelButton();
      this._renderMenuList();
    }

    private _renderPanelButton(): void {
      const pinned = this._store.getPinnedAccountState();
      if (!pinned) {
        this._panelIcon.gicon = this._store.getIconForFile(
          'api-money-symbolic.svg',
        );
        this._panelLabel.visible = false;
        return;
      }

      const provider = getProvider(pinned.account.providerId);
      this._panelIcon.gicon = this._store.getIconForFile(
        provider?.iconFile ?? 'api-money-symbolic.svg',
      );

      const compact = this._store.settings.get_boolean(
        'topbar-compact-decimals',
      ) as boolean;
      const unit = pinned.snapshot?.unit ?? provider?.unit ?? 'usd';
      this._panelLabel.visible = true;
      this._panelLabel.text = pinned.snapshot
        ? formatMetricValue(pinned.snapshot.balanceUsd, unit, compact)
        : pinned.isLoading
          ? '…'
          : unit === 'usd'
            ? '$—'
            : '—';

      const classes = ['api-money-panel-label'];
      if (pinned.isStale) classes.push('stale');
      else if (pinned.severity === 'critical') classes.push('critical');
      else if (pinned.severity === 'warning') classes.push('warning');
      this._panelLabel.style_class = classes.join(' ');
    }

    private _renderMenuList(): void {
      this._listBox.destroy_all_children();
      const states = this._store.getAccountStates();

      if (states.length === 0) {
        this._listBox.add_child(
          new St.Label({
            text: 'No API accounts configured yet.\nClick Settings below to add one.',
            style_class: 'api-money-empty',
          }),
        );
      } else {
        for (const state of states) {
          this._listBox.add_child(
            createAccountRow(state, this._store, {
              onActivated: () => this.menu.close(),
            }),
          );
        }
      }

      if (this._store.isRefreshing) {
        this._footerLabel.text = 'Refreshing balances…';
      } else {
        const lastUpdated = this._store.getLastUpdatedTimestamp();
        this._footerLabel.text = lastUpdated
          ? `Updated ${formatRelativeTime(lastUpdated)}`
          : 'Not fetched yet';
      }
    }

    override destroy(): void {
      this._unsubscribe?.();
      this._listBox?.destroy();
      this._listBox = null;
      this._footerLabel?.destroy();
      this._footerLabel = null;
      this._panelIcon?.destroy();
      this._panelIcon = null;
      this._panelLabel?.destroy();
      this._panelLabel = null;
      super.destroy();
    }
  },
);
