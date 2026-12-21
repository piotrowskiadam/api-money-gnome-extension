import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import { formatRelativeTime } from '../core/format.js';
import type { ApiMoneyStore } from './store.js';
import { createAccountRow } from './topbar.js';

const DRAG_THRESHOLD_PX = 6;

const ApiMoneyDesktopActor = GObject.registerClass(
  class ApiMoneyDesktopActor extends St.BoxLayout {
    private _store: ApiMoneyStore;
    private _openPreferences: () => void;
    private _headerBox: any;
    private _titleLabel: any;
    private _listBox: any;
    private _footerLabel: any;
    private _lockIcon: any;
    private _contextMenu: any;
    private _menuManager: any;
    private _lockMenuItem: any;
    private _framelessMenuItem: any;
    private _unsubscribe: () => void;
    private _settingsSignalIds: number[] = [];
    private _monitorsChangedId: number | null = null;

    private _pointerDown = false;
    private _dragging = false;
    private _savingPosition = false;
    private _dragStartX = 0;
    private _dragStartY = 0;
    private _actorStartX = 0;
    private _actorStartY = 0;
    private _stageEventId: number | null = null;

    constructor(store: ApiMoneyStore, openPreferences: () => void) {
      super({
        orientation: Clutter.Orientation.VERTICAL,
        reactive: true,
        style_class: 'api-money-desktop-widget',
      });

      this._store = store;
      this._openPreferences = openPreferences;

      this._buildLayout();
      this._buildContextMenu();

      Main.layoutManager._backgroundGroup.add_child(this);
      Main.layoutManager._backgroundGroup.set_child_above_sibling(this, null);
      this._applyStyleAndPosition();

      this.connect('button-press-event', (_actor: any, event: any) =>
        this._onButtonPress(event),
      );

      const styleKeys = [
        'widget-x',
        'widget-y',
        'widget-opacity',
        'widget-scale',
        'widget-frameless',
        'widget-show-header',
        'widget-border-radius',
        'widget-locked',
      ];
      for (const key of styleKeys) {
        this._settingsSignalIds.push(
          this._store.settings.connect(`changed::${key}`, () => {
            if (this._savingPosition) return;
            this._applyStyleAndPosition();
            this._render();
          }),
        );
      }

      this._monitorsChangedId = Main.layoutManager.connect(
        'monitors-changed',
        () => this._applyStyleAndPosition(),
      );

      this._render();
      this._unsubscribe = this._store.subscribe(() => this._render());
    }

    vfunc_allocate(box: any): void {
      if (this._dragging) {
        super.vfunc_allocate(box);
        return;
      }
      const { x, y } = this._getStagePosition();
      box.set_origin(x, y);
      super.vfunc_allocate(box);
    }

    private _buildLayout(): void {
      this._headerBox = new St.BoxLayout({
        style_class: 'api-money-widget-header',
        x_expand: true,
        y_align: Clutter.ActorAlign.CENTER,
      });

      this._titleLabel = new St.Label({
        text: 'API Money',
        style_class: 'api-money-widget-title',
        x_expand: true,
        y_align: Clutter.ActorAlign.CENTER,
      });
      this._headerBox.add_child(this._titleLabel);

      const refreshBtn = new St.Button({
        style_class: 'api-money-widget-action-btn',
        reactive: true,
        can_focus: true,
        child: new St.Icon({
          icon_name: 'view-refresh-symbolic',
          icon_size: 14,
        }),
      });
      refreshBtn.connect('clicked', () => {
        void this._store.refreshAll();
      });
      this._headerBox.add_child(refreshBtn);

      this._lockIcon = new St.Icon({
        icon_name: 'changes-allow-symbolic',
        icon_size: 14,
      });
      const lockBtn = new St.Button({
        style_class: 'api-money-widget-action-btn',
        reactive: true,
        can_focus: true,
        child: this._lockIcon,
      });
      lockBtn.connect('clicked', () => {
        const locked = this._store.settings.get_boolean(
          'widget-locked',
        ) as boolean;
        this._store.settings.set_boolean('widget-locked', !locked);
      });
      this._headerBox.add_child(lockBtn);

      const prefsBtn = new St.Button({
        style_class: 'api-money-widget-action-btn',
        reactive: true,
        can_focus: true,
        child: new St.Icon({
          icon_name: 'preferences-system-symbolic',
          icon_size: 14,
        }),
      });
      prefsBtn.connect('clicked', () => {
        this._openPreferences();
      });
      this._headerBox.add_child(prefsBtn);

      this.add_child(this._headerBox);

      this._listBox = new St.BoxLayout({
        orientation: Clutter.Orientation.VERTICAL,
        style_class: 'api-money-list',
        x_expand: true,
      });
      this.add_child(this._listBox);

      this._footerLabel = new St.Label({
        text: '',
        style_class: 'api-money-footer-meta',
      });
      this.add_child(this._footerLabel);
    }

    private _buildContextMenu(): void {
      this._menuManager = new PopupMenu.PopupMenuManager(this);
      this._contextMenu = new PopupMenu.PopupMenu(this, 0.5, St.Side.TOP);
      Main.uiGroup.add_child(this._contextMenu.actor);
      this._contextMenu.actor.hide();
      this._menuManager.addMenu(this._contextMenu);

      const refreshItem = new PopupMenu.PopupImageMenuItem(
        'Refresh now',
        'view-refresh-symbolic',
      );
      refreshItem.connect('activate', () => {
        void this._store.refreshAll();
      });
      this._contextMenu.addMenuItem(refreshItem);

      this._lockMenuItem = new PopupMenu.PopupSwitchMenuItem(
        'Lock Position',
        this._store.settings.get_boolean('widget-locked') as boolean,
      );
      this._lockMenuItem.connect('toggled', (item: any) => {
        this._store.settings.set_boolean('widget-locked', item.state);
      });
      this._contextMenu.addMenuItem(this._lockMenuItem);

      this._framelessMenuItem = new PopupMenu.PopupSwitchMenuItem(
        'Frameless Mode',
        this._store.settings.get_boolean('widget-frameless') as boolean,
      );
      this._framelessMenuItem.connect('toggled', (item: any) => {
        this._store.settings.set_boolean('widget-frameless', item.state);
      });
      this._contextMenu.addMenuItem(this._framelessMenuItem);

      this._contextMenu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());

      const settingsItem = new PopupMenu.PopupImageMenuItem(
        'Widget Settings',
        'preferences-system-symbolic',
      );
      settingsItem.connect('activate', () => {
        this._openPreferences();
      });
      this._contextMenu.addMenuItem(settingsItem);
    }

    private _getPrimaryMonitorOrigin(): { x: number; y: number } {
      const monitor = Main.layoutManager.primaryMonitor;
      if (!monitor) return { x: 0, y: 0 };
      return { x: monitor.x as number, y: monitor.y as number };
    }

    private _isOnAnyMonitor(stageX: number, stageY: number): boolean {
      const monitors = (Main.layoutManager.monitors ?? []) as Array<{
        x: number;
        y: number;
        width: number;
        height: number;
      }>;
      if (monitors.length === 0) return true;
      return monitors.some(
        (m) =>
          stageX >= m.x - 40 &&
          stageX < m.x + m.width - 40 &&
          stageY >= m.y &&
          stageY < m.y + m.height - 40,
      );
    }

    private _getStagePosition(): { x: number; y: number } {
      const origin = this._getPrimaryMonitorOrigin();
      const offsetX = this._store.settings.get_int('widget-x') as number;
      const offsetY = this._store.settings.get_int('widget-y') as number;

      let stageX = origin.x + offsetX;
      let stageY = origin.y + offsetY;

      if (!this._isOnAnyMonitor(stageX, stageY)) {
        stageX = origin.x + 40;
        stageY = origin.y + 80;
      }

      return { x: stageX, y: stageY };
    }

    private _getScale(): number {
      const pct = this._store.settings.get_int('widget-scale') as number;
      return Math.max(0.75, Math.min(2.0, pct / 100));
    }

    private _applyStyleAndPosition(): void {
      const scale = this._getScale();
      const frameless = this._store.settings.get_boolean(
        'widget-frameless',
      ) as boolean;
      const showHeader = this._store.settings.get_boolean(
        'widget-show-header',
      ) as boolean;
      const locked = this._store.settings.get_boolean(
        'widget-locked',
      ) as boolean;
      const opacity = this._store.settings.get_int('widget-opacity') as number;
      const radius = this._store.settings.get_int(
        'widget-border-radius',
      ) as number;

      this._headerBox.visible = showHeader;
      this._lockIcon.icon_name = locked
        ? 'changes-prevent-symbolic'
        : 'changes-allow-symbolic';
      this._lockMenuItem?.setToggleState(locked);
      this._framelessMenuItem?.setToggleState(frameless);

      this.style_class = frameless
        ? 'api-money-desktop-widget frameless'
        : 'api-money-desktop-widget';

      const minWidth = Math.round(260 * scale);
      const padV = frameless ? Math.round(6 * scale) : Math.round(14 * scale);
      const padH = frameless ? Math.round(8 * scale) : Math.round(16 * scale);
      const alpha = Math.max(0, Math.min(1, opacity / 100)).toFixed(2);

      const styleRules = [
        `min-width: ${minWidth}px;`,
        `padding: ${padV}px ${padH}px;`,
        `spacing: ${Math.round(8 * scale)}px;`,
      ];

      if (!frameless) {
        styleRules.push(`background-color: rgba(14, 14, 17, ${alpha});`);
        styleRules.push(`border-radius: ${radius}px;`);
      }

      this.set_style(styleRules.join(' '));
      this._titleLabel.set_style(`font-size: ${Math.round(12 * scale)}px;`);
      this._footerLabel.set_style(`font-size: ${Math.round(10 * scale)}px;`);

      const { x, y } = this._getStagePosition();
      this.set_position(x, y);
      this.queue_relayout();
    }

    private _onButtonPress(event: any): number {
      const button = event.get_button();
      if (button === 3) {
        this._contextMenu?.toggle();
        return Clutter.EVENT_STOP;
      }

      if (button !== 1) {
        return Clutter.EVENT_PROPAGATE;
      }

      if (this._store.settings.get_boolean('widget-locked')) {
        return Clutter.EVENT_PROPAGATE;
      }

      const [stageX, stageY] = event.get_coords();
      this._pointerDown = true;
      this._dragging = false;
      this._dragStartX = stageX;
      this._dragStartY = stageY;
      this._actorStartX = this.x;
      this._actorStartY = this.y;

      this._detachStageListener();
      this._stageEventId = (globalThis as any).global.stage.connect(
        'captured-event',
        (_stage: any, stageEvent: any) => this._onStageEvent(stageEvent),
      );

      // Propagate so child St.Buttons still receive clicks if user doesn't drag
      return Clutter.EVENT_PROPAGATE;
    }

    private _onStageEvent(event: any): number {
      if (!this._pointerDown) return Clutter.EVENT_PROPAGATE;
      const type = event.type();

      if (type === Clutter.EventType.MOTION) {
        const [stageX, stageY] = event.get_coords();
        const dx = stageX - this._dragStartX;
        const dy = stageY - this._dragStartY;

        if (!this._dragging && Math.hypot(dx, dy) >= DRAG_THRESHOLD_PX) {
          this._dragging = true;
        }

        if (this._dragging) {
          this.set_position(
            Math.round(this._actorStartX + dx),
            Math.round(this._actorStartY + dy),
          );
          return Clutter.EVENT_STOP;
        }
        return Clutter.EVENT_PROPAGATE;
      }

      if (type === Clutter.EventType.BUTTON_RELEASE) {
        this._pointerDown = false;
        this._detachStageListener();

        if (this._dragging) {
          this._dragging = false;
          const origin = this._getPrimaryMonitorOrigin();
          const finalX = Math.round(this.x - origin.x);
          const finalY = Math.round(this.y - origin.y);
          this._savingPosition = true;
          try {
            this._store.settings.set_int('widget-x', finalX);
            this._store.settings.set_int('widget-y', finalY);
          } finally {
            this._savingPosition = false;
          }
          this._applyStyleAndPosition();
          return Clutter.EVENT_STOP;
        }

        // Normal click (< threshold): let child St.Button handle release & fire clicked
        return Clutter.EVENT_PROPAGATE;
      }

      return Clutter.EVENT_PROPAGATE;
    }

    private _detachStageListener(): void {
      if (this._stageEventId !== null) {
        (globalThis as any).global.stage.disconnect(this._stageEventId);
        this._stageEventId = null;
      }
    }

    private _render(): void {
      this._listBox.destroy_all_children();
      const states = this._store.getAccountStates();
      const scale = this._getScale();
      const frameless = this._store.settings.get_boolean(
        'widget-frameless',
      ) as boolean;

      if (states.length === 0) {
        this._listBox.add_child(
          new St.Label({
            text: 'No API accounts yet.\nOpen Settings to add one.',
            style_class: 'api-money-empty',
          }),
        );
      } else {
        for (const state of states) {
          this._listBox.add_child(
            createAccountRow(state, this._store, { scale, frameless }),
          );
        }
      }

      if (this._store.isRefreshing) {
        this._footerLabel.text = 'Refreshing…';
      } else {
        const lastUpdated = this._store.getLastUpdatedTimestamp();
        this._footerLabel.text = lastUpdated
          ? `Updated ${formatRelativeTime(lastUpdated)}`
          : 'Not fetched yet';
      }
    }

    destroy(): void {
      this._pointerDown = false;
      this._dragging = false;
      this._detachStageListener();
      this._unsubscribe?.();
      if (this._monitorsChangedId !== null) {
        Main.layoutManager.disconnect(this._monitorsChangedId);
        this._monitorsChangedId = null;
      }
      for (const id of this._settingsSignalIds) {
        this._store.settings.disconnect(id);
      }
      this._settingsSignalIds = [];
      if (this._contextMenu) {
        this._menuManager?.removeMenu(this._contextMenu);
        this._contextMenu.destroy();
        this._contextMenu = null;
      }
      this._menuManager = null;
      this._listBox?.destroy();
      this._listBox = null;
      this._footerLabel?.destroy();
      this._footerLabel = null;
      this._headerBox?.destroy();
      this._headerBox = null;
      this._titleLabel = null;
      this._lockIcon = null;
      super.destroy();
    }
  },
);

export class DesktopWidget {
  private _actor: any;

  constructor(store: ApiMoneyStore, openPreferences: () => void) {
    this._actor = new ApiMoneyDesktopActor(store, openPreferences);
  }

  destroy(): void {
    this._actor?.destroy();
    this._actor = null;
  }
}
