import { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { DesktopWidget } from './gnome/desktopWidget.js';
import { ApiMoneyStore } from './gnome/store.js';
import { TopbarIndicator } from './gnome/topbar.js';

export default class ApiMoneyExtension extends Extension {
  private _settings: any = null;
  private _store: ApiMoneyStore | null = null;
  private _topbar: any = null;
  private _desktopWidget: DesktopWidget | null = null;
  private _modeSignalIds: number[] = [];

  override enable(): void {
    this._settings = this.getSettings();
    this._store = new ApiMoneyStore(this._settings, this.path);

    this._syncDisplayModes();

    this._modeSignalIds.push(
      this._settings.connect('changed::show-topbar', () =>
        this._syncDisplayModes(),
      ),
      this._settings.connect('changed::show-desktop-widget', () =>
        this._syncDisplayModes(),
      ),
    );
  }

  override disable(): void {
    for (const id of this._modeSignalIds) {
      this._settings?.disconnect(id);
    }
    this._modeSignalIds = [];

    this._destroyTopbar();
    this._destroyDesktopWidget();

    this._store?.destroy();
    this._store = null;
    this._settings = null;
  }

  private _syncDisplayModes(): void {
    if (!this._settings || !this._store) return;

    const showTopbar = this._settings.get_boolean('show-topbar') as boolean;
    const showWidget = this._settings.get_boolean(
      'show-desktop-widget',
    ) as boolean;

    if (showTopbar && !this._topbar) {
      this._topbar = new TopbarIndicator(this._store, () =>
        this.openPreferences(),
      );
      Main.panel.addToStatusArea(this.uuid, this._topbar, 1, 'right');
    } else if (!showTopbar && this._topbar) {
      this._destroyTopbar();
    }

    if (showWidget && !this._desktopWidget) {
      this._desktopWidget = new DesktopWidget(this._store, () =>
        this.openPreferences(),
      );
    } else if (!showWidget && this._desktopWidget) {
      this._destroyDesktopWidget();
    }
  }

  private _destroyTopbar(): void {
    this._topbar?.destroy();
    this._topbar = null;
  }

  private _destroyDesktopWidget(): void {
    this._desktopWidget?.destroy();
    this._desktopWidget = null;
  }
}
