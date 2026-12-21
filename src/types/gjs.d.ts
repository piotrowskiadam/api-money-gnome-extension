// Minimal ambient declarations for GJS / GNOME Shell 46-51 ESM imports.
// Keeps strict TypeScript checking for all our own application code without
// pulling heavy version-pinned GIR type packages.

declare module 'gi://St' {
  const St: any;
  export default St;
}

declare module 'gi://GLib' {
  const GLib: any;
  export default GLib;
}

declare module 'gi://Gio' {
  const Gio: any;
  export default Gio;
}

declare module 'gi://GObject' {
  const GObject: any;
  export default GObject;
}

declare module 'gi://Clutter' {
  const Clutter: any;
  export default Clutter;
}

declare module 'gi://Soup?version=3.0' {
  const Soup: any;
  export default Soup;
}

declare module 'gi://Secret?version=1' {
  const Secret: any;
  export default Secret;
}

declare module 'gi://Gtk' {
  const Gtk: any;
  export default Gtk;
}

declare module 'gi://Adw' {
  const Adw: any;
  export default Adw;
}

declare module 'resource:///org/gnome/shell/extensions/extension.js' {
  export class Extension {
    metadata: any;
    uuid: string;
    path: string;
    dir: any;
    constructor(metadata: any);
    getSettings(schema?: string): any;
    openPreferences(): void;
    enable(): void;
    disable(): void;
  }
}

declare module 'resource:///org/gnome/shell/ui/main.js' {
  export const panel: any;
  export const layoutManager: any;
  export const uiGroup: any;
  export function notify(title: string, body: string): void;
}

declare module 'resource:///org/gnome/shell/ui/panelMenu.js' {
  export class Button {
    menu: any;
    constructor(menuAlignment: number, nameText: string, dontCreateMenu?: boolean);
    add_child(child: any): void;
    destroy(): void;
  }
}

declare module 'resource:///org/gnome/shell/ui/popupMenu.js' {
  export class PopupMenu {
    actor: any;
    constructor(sourceActor: any, arrowAlignment: number, arrowSide: any);
    addMenuItem(item: any): void;
    toggle(): void;
    open(animate?: boolean): void;
    close(animate?: boolean): void;
    destroy(): void;
  }
  export class PopupMenuManager {
    constructor(owner: any);
    addMenu(menu: any): void;
    removeMenu(menu: any): void;
  }
  export class PopupBaseMenuItem {
    actor: any;
    constructor(params?: any);
    add_child(child: any): void;
    connect(signal: string, cb: (...args: any[]) => void): number;
    destroy(): void;
  }
  export class PopupImageMenuItem extends PopupBaseMenuItem {
    constructor(text: string, icon: any, params?: any);
  }
  export class PopupSwitchMenuItem extends PopupBaseMenuItem {
    state: boolean;
    constructor(text: string, active: boolean, params?: any);
    setToggleState(state: boolean): void;
  }
  export class PopupSeparatorMenuItem extends PopupBaseMenuItem {
    constructor(text?: string);
  }
}

declare module 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js' {
  export class ExtensionPreferences {
    metadata: any;
    path: string;
    dir: any;
    getSettings(schema?: string): any;
    fillPreferencesWindow(window: any): Promise<void> | void;
  }
}
