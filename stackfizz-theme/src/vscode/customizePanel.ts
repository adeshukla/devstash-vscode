import * as vscode from "vscode";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import {
  DEFAULTS, GROUPS, LOOKS, SYNTAX, THEME_LABEL, WINDOW, applyPreset, applySaved, buildTheme, check, paletteFor, saveTheme,
  type Choices, type GroupId, type LookId, type SavedTheme, type SyntaxRole, type Variant, type WindowRole,
} from "../lib/palette";
import type { PanelState, PresetCard } from "../lib/panelState";
import { THEME, applyChoices, followsOs, reset, restore, setFollowOs, takeSnapshot, type Snapshot, type Store } from "../lib/settings";
import { CATALOG } from "../lib/fontCatalog";
import { onDisk, totalSize } from "../lib/fontInstall";
import { FONTS, PROFILES, applyText, restoreText, type Originals, type ProfileId } from "../lib/text";
import { currentEnv, installFont } from "./fontInstaller";
import { MAX_LOOK_BYTES, exportLook, importLook, parseMessage, parseSavedThemes, parseStoredChoices, withChoices, type PanelMessage } from "../lib/validate";

export const CHOICES_KEY = "devstack.theme.choices";
/** Text settings the user had before we changed them (see lib/text.ts). */
export const ORIGINALS_KEY = "devstack.theme.textOriginals";
/** Themes you saved with "Save as my theme". */
export const SAVED_KEY = "devstack.theme.saved";
export const VIEW_ID = "devstack.theme.view";

/** User settings only: reads the global value and writes to the Global target. */
export const userSettings: Store = {
  get: (key) => vscode.workspace.getConfiguration().inspect(key)?.globalValue,
  update: (key, value) => Promise.resolve(vscode.workspace.getConfiguration().update(key, value, vscode.ConfigurationTarget.Global)),
};

export function storedChoices(context: vscode.ExtensionContext): Choices {
  return withChoices(DEFAULTS, parseStoredChoices(context.globalState.get(CHOICES_KEY)));
}

function storedOriginals(context: vscode.ExtensionContext): Originals {
  const v = context.globalState.get<unknown>(ORIGINALS_KEY);
  return typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Originals) : {};
}

/** Asks, then removes only our keys and puts text settings back. Your saved themes are kept. */
export async function confirmReset(context: vscode.ExtensionContext): Promise<boolean> {
  const yes = vscode.l10n.t("Reset");
  const answer = await vscode.window.showWarningMessage(
    vscode.l10n.t("Remove all Stackfizz Theme customizations from your user settings? Your other settings stay as they are."),
    { modal: true },
    yes,
  );
  if (answer !== yes) return false;
  await reset(userSettings);
  await restoreText(userSettings, storedOriginals(context));
  await context.globalState.update(CHOICES_KEY, undefined);
  await context.globalState.update(ORIGINALS_KEY, undefined);
  void vscode.window.showInformationMessage(vscode.l10n.t("Stackfizz Theme customizations removed."));
  return true;
}

/** Literal l10n calls (not a lookup of keys) so every string is found when translating. */
function groupLabels(): Record<GroupId, string> {
  return {
    neon: vscode.l10n.t("Neon"),
    clean: vscode.l10n.t("Clean"),
    pastel: vscode.l10n.t("Pastel"),
    contrast: vscode.l10n.t("Contrast"),
    yours: vscode.l10n.t("Yours"),
  };
}

function lookTexts(): Record<LookId, [string, string]> {
  return {
    neon: [vscode.l10n.t("Neon Night"), vscode.l10n.t("Hot pink and electric cyan on ink blue. Loud and crisp.")],
    dusk: [vscode.l10n.t("Retro Dusk"), vscode.l10n.t("Violet sky with magenta, gold and mint.")],
    volt: [vscode.l10n.t("Volt"), vscode.l10n.t("Lime, cyan and coral on carbon black.")],
    carbon: [vscode.l10n.t("Carbon"), vscode.l10n.t("Near-black, crisp greys and one blue.")],
    mono: [vscode.l10n.t("Mono"), vscode.l10n.t("Black, white and one orange. Keywords in bold.")],
    polar: [vscode.l10n.t("Polar"), vscode.l10n.t("Cool blue-black with a sky accent. Calm and sharp.")],
    mallow: [vscode.l10n.t("Mallow"), vscode.l10n.t("Lilac, baby blue, mint and peach. Cosy.")],
    meadow: [vscode.l10n.t("Meadow"), vscode.l10n.t("Sage, blush and butter. Rests the eyes.")],
    peach: [vscode.l10n.t("Peach"), vscode.l10n.t("Apricot, rose and cream on cocoa.")],
    vivid: [vscode.l10n.t("Vivid"), vscode.l10n.t("Punchy syntax, strong separation. Easy to scan.")],
    punch: [vscode.l10n.t("Punch"), vscode.l10n.t("Coral, gold and teal on espresso.")],
    clearsight: [vscode.l10n.t("Clear Sight"), vscode.l10n.t("Colour-blind safe: blue, orange and yellow.")],
    ink: [vscode.l10n.t("High Ink"), vscode.l10n.t("Maximum contrast, 7:1 and up.")],
    tonal: [vscode.l10n.t("From your colour"), vscode.l10n.t("Pick one colour; the whole theme is made from it.")],
  };
}

function syntaxTexts(): Record<SyntaxRole, string> {
  return {
    kw: vscode.l10n.t("Keywords"),
    fn: vscode.l10n.t("Functions"),
    str: vscode.l10n.t("Strings"),
    num: vscode.l10n.t("Numbers & constants"),
    type: vscode.l10n.t("Types & classes"),
    prop: vscode.l10n.t("Properties"),
    var: vscode.l10n.t("Variables"),
    cmt: vscode.l10n.t("Comments"),
    pun: vscode.l10n.t("Punctuation"),
  };
}
/** Code examples are code, so they aren't translated. */
const SYNTAX_EXAMPLE: Record<SyntaxRole, string> = { kw: "class, return", fn: "total()", str: "'amount'", num: "0.2, true", type: "Invoice", prop: "->taxRate", var: "$invoice", cmt: "// note", pun: "( ) ; ->" };

function windowTexts(): Record<WindowRole, string> {
  return {
    editor: vscode.l10n.t("Editor background"),
    side: vscode.l10n.t("Side bar"),
    frame: vscode.l10n.t("Activity and title bar"),
    panel: vscode.l10n.t("Terminal and panel"),
    status: vscode.l10n.t("Status bar"),
    border: vscode.l10n.t("Borders between areas"),
    accent: vscode.l10n.t("Accent (tabs, buttons, links)"),
    sel: vscode.l10n.t("Selection"),
    cursor: vscode.l10n.t("Cursor"),
    lineHL: vscode.l10n.t("Current line"),
    fg: vscode.l10n.t("Default text"),
  };
}

function profileLabels(): Record<ProfileId, string> {
  return {
    compact: vscode.l10n.t("Compact"),
    balanced: vscode.l10n.t("Balanced"),
    comfortable: vscode.l10n.t("Comfortable"),
    presentation: vscode.l10n.t("Presentation"),
  };
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * The Stackfizz Theme side view (activity bar). Every change is written to user settings at once (that
 * is how it shows live). Cancel puts back the snapshot taken when the view opened or was last saved.
 */
export class CustomizeView implements vscode.WebviewViewProvider {
  private view: vscode.WebviewView | undefined;
  private choices: Choices;
  private originals: Originals;
  private savedThemes: SavedTheme[];
  private saved!: { snapshot: Snapshot; choices: Choices; originals: Originals };
  private writes: Promise<void> = Promise.resolve();
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly context: vscode.ExtensionContext) {
    this.choices = storedChoices(context);
    this.originals = storedOriginals(context);
    this.savedThemes = parseSavedThemes(context.globalState.get(SAVED_KEY));
  }

  /** Opens the view (the Customize command and the activity bar icon both land here). */
  static reveal(): Thenable<unknown> {
    return vscode.commands.executeCommand(`${VIEW_ID}.focus`);
  }

  resolveWebviewView(view: vscode.WebviewView): void {
    this.view = view;
    this.choices = storedChoices(this.context);
    this.originals = storedOriginals(this.context);
    this.savedThemes = parseSavedThemes(this.context.globalState.get(SAVED_KEY));
    this.markSaved();
    view.webview.options = { enableScripts: true, enableCommandUris: false, localResourceRoots: [vscode.Uri.joinPath(this.context.extensionUri, "dist", "webview")] };
    view.webview.html = this.html(view.webview);
    const subs = [
      view.webview.onDidReceiveMessage((m: unknown) => void this.onMessage(m)),
      vscode.window.onDidChangeActiveColorTheme(() => this.push()),
      vscode.workspace.onDidChangeConfiguration((e) => e.affectsConfiguration("window.autoDetectColorScheme") && this.push()),
    ];
    view.onDidDispose(() => {
      this.view = undefined;
      if (this.timer) {
        clearTimeout(this.timer);
        this.flush();
      }
      subs.forEach((s) => s.dispose());
    });
  }

  private markSaved(): void {
    this.saved = { snapshot: takeSnapshot(userSettings), choices: this.choices, originals: this.originals };
  }

  private variant(): Variant {
    const kind = vscode.window.activeColorTheme.kind;
    return kind === vscode.ColorThemeKind.Light || kind === vscode.ColorThemeKind.HighContrastLight ? "day" : "night";
  }

  private onStackfizz(): boolean {
    const name = vscode.workspace.getConfiguration().get<string>(THEME);
    return name === THEME_LABEL.night || name === THEME_LABEL.day;
  }

  /** Writes after the user pauses (colour pickers and sliders send many events), one write at a time. */
  private change(next: Choices): void {
    this.choices = next;
    this.push();
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), 150);
  }

  private flush(): void {
    this.timer = undefined;
    const choices = this.choices;
    this.writes = this.writes
      .then(async () => {
        await applyChoices(userSettings, choices);
        this.originals = await applyText(userSettings, choices.text, this.originals);
        await this.context.globalState.update(CHOICES_KEY, choices);
        await this.context.globalState.update(ORIGINALS_KEY, this.originals);
      })
      .catch((e: unknown) => void vscode.window.showErrorMessage(vscode.l10n.t("Could not update your settings: {0}", String(e))));
  }

  private async settled(): Promise<void> {
    if (this.timer) {
      clearTimeout(this.timer);
      this.flush();
    }
    await this.writes;
  }

  private async storeSaved(list: SavedTheme[]): Promise<void> {
    this.savedThemes = list;
    await this.context.globalState.update(SAVED_KEY, list);
  }

  private async onMessage(raw: unknown): Promise<void> {
    const msg: PanelMessage | undefined = parseMessage(raw);
    if (!msg) return;
    switch (msg.type) {
      case "ready":
        return this.push();
      case "set":
        return this.change(withChoices(this.choices, msg.choices));
      case "look":
        return this.change(applyPreset(this.choices, msg.look));
      case "profile":
        return this.change({ ...this.choices, text: { ...this.choices.text, ...PROFILES[msg.profile] } });
      case "installFont":
        if (await installFont(msg.font)) this.change({ ...this.choices, text: { ...this.choices.text, font: msg.font } });
        return;
      case "fix": {
        const w = check(this.choices).find((x) => x.role === msg.role && x.variant === msg.variant);
        if (!w) return;
        const colours = { ...this.choices.colours, [msg.variant]: { ...this.choices.colours[msg.variant], [msg.role]: w.fix } };
        return this.change({ ...this.choices, colours });
      }
      case "saveTheme":
        await this.storeSaved(saveTheme(this.choices, msg.name, this.savedThemes));
        void vscode.window.setStatusBarMessage(vscode.l10n.t("Stackfizz Theme: saved as \"{0}\".", this.savedThemes.at(-1)!.name), 3000);
        return this.push();
      case "applySaved": {
        const s = this.savedThemes.find((x) => x.id === msg.id);
        if (s) this.change(applySaved(this.choices, s));
        return;
      }
      case "deleteSaved": {
        const s = this.savedThemes.find((x) => x.id === msg.id);
        if (!s) return;
        const del = vscode.l10n.t("Delete");
        if ((await vscode.window.showWarningMessage(vscode.l10n.t("Delete your theme \"{0}\"?", s.name), { modal: true }, del)) !== del) return;
        await this.storeSaved(this.savedThemes.filter((x) => x.id !== msg.id));
        return this.push();
      }
      case "followOs":
        await setFollowOs(userSettings, msg.on);
        return this.push();
      case "useTheme":
        await userSettings.update(THEME, THEME_LABEL[msg.variant]);
        return this.push();
      case "save":
        await this.settled();
        this.markSaved();
        void vscode.window.setStatusBarMessage(vscode.l10n.t("Stackfizz Theme: saved."), 3000);
        return;
      case "cancel":
        await this.settled();
        await restore(userSettings, this.saved.snapshot);
        this.choices = this.saved.choices;
        this.originals = this.saved.originals;
        await this.context.globalState.update(CHOICES_KEY, this.choices);
        await this.context.globalState.update(ORIGINALS_KEY, this.originals);
        return this.push();
      case "reset":
        await this.settled();
        if (await confirmReset(this.context)) {
          this.choices = DEFAULTS;
          this.originals = {};
          this.markSaved();
          this.push();
        }
        return;
      case "export":
        return this.exportLook();
      case "import":
        return this.importLook();
    }
  }

  private async exportLook(): Promise<void> {
    const uri = await vscode.window.showSaveDialog({ defaultUri: vscode.Uri.file("stackfizz-look.json"), filters: { [vscode.l10n.t("Stackfizz look")]: ["json"] } });
    if (!uri) return;
    try {
      await vscode.workspace.fs.writeFile(uri, new TextEncoder().encode(exportLook(this.choices)));
    } catch (e) {
      void vscode.window.showErrorMessage(vscode.l10n.t("Could not save the look: {0}", String(e)));
    }
  }

  private async importLook(): Promise<void> {
    const [uri] = (await vscode.window.showOpenDialog({ canSelectMany: false, filters: { [vscode.l10n.t("Stackfizz look")]: ["json"] } })) ?? [];
    if (!uri) return;
    let text: string;
    try {
      if ((await vscode.workspace.fs.stat(uri)).size > MAX_LOOK_BYTES) {
        void vscode.window.showErrorMessage(vscode.l10n.t("That file is larger than 64 KB, so it isn't a look file."));
        return;
      }
      text = new TextDecoder().decode(await vscode.workspace.fs.readFile(uri));
    } catch (e) {
      void vscode.window.showErrorMessage(vscode.l10n.t("Could not read the file: {0}", String(e)));
      return;
    }
    const r = importLook(text);
    if (!r.ok) {
      const message =
        r.error === "tooBig"
          ? vscode.l10n.t("That file is larger than 64 KB, so it isn't a look file.")
          : r.error === "notJson"
            ? vscode.l10n.t("That file isn't valid JSON.")
            : r.error === "notLook"
              ? vscode.l10n.t("That file isn't a Stackfizz look.")
              : vscode.l10n.t("That look has an invalid value for \"{0}\".", r.field ?? "");
      void vscode.window.showErrorMessage(message);
      return;
    }
    this.change(withChoices(this.choices, r.choices));
    void vscode.window.showInformationMessage(vscode.l10n.t("Look imported."));
  }

  private push(): void {
    if (!this.view) return;
    const variant = this.variant();
    const theme = buildTheme(this.choices, variant);
    const looks = lookTexts();
    const groups = groupLabels();
    const syn = syntaxTexts();
    const win = windowTexts();
    const profiles = profileLabels();
    const mine = this.choices.colours[variant];
    const env = currentEnv();
    const thumbOf = (c: Pick<Choices, "look" | "seed" | "colours">): string[] => {
      const p = { ...paletteFor(c, variant), ...c.colours[variant] };
      return [p.frame, p.side, p.editor, p.kw, p.fn, p.str].map((x) => x.slice(0, 7));
    };
    const presetCard = (id: LookId): PresetCard => ({ id, label: looks[id][0], hint: looks[id][1], thumb: thumbOf({ look: id, seed: this.choices.seed, colours: { night: {}, day: {} } }) });
    const savedCards: PresetCard[] = this.savedThemes.map((s) => ({ id: s.id, label: s.name, hint: vscode.l10n.t("Based on {0}", looks[s.look][0]), thumb: thumbOf(s), saved: true }));
    const activeSaved = this.savedThemes.find((s) => s.look === this.choices.look && same(s.colours, this.choices.colours) && same(s.styles, this.choices.styles) && same(s.seed, this.choices.seed))?.id;
    const look = LOOKS[this.choices.look];
    const styleOf = (k: SyntaxRole) => this.choices.styles[k] ?? { b: (look.bold ?? []).includes(k), i: k === "cmt" };
    const state: PanelState = {
      type: "state",
      choices: this.choices,
      variant,
      onStackfizz: this.onStackfizz(),
      followOs: followsOs(userSettings),
      groups: GROUPS.map(([g, ids]) => ({ id: g, label: groups[g], cards: [...ids.map(presetCard), ...(g === "yours" ? savedCards : [])] })),
      ...(activeSaved ? { activeSaved } : {}),
      syntax: SYNTAX.map((k) => ({ id: k, label: syn[k], example: SYNTAX_EXAMPLE[k], colour: theme.roles[k], mine: !!mine[k], ...styleOf(k) })),
      window: WINDOW.map((k) => ({ id: k, label: win[k], colour: theme.roles[k], mine: !!mine[k] })),
      preview: theme.roles,
      fonts: FONTS.map((f) => ({
        id: f.id,
        family: f.family,
        ...("also" in f ? { also: f.also } : {}),
        note: "bundled" in f ? vscode.l10n.t("comes with {0}", f.bundled) : "",
        ...(CATALOG[f.id] ? { installMb: (totalSize(f.id) / 1_048_576).toFixed(1) } : {}),
        onDisk: onDisk(f.id, env, existsSync),
      })),
      profiles: (Object.keys(PROFILES) as ProfileId[]).map((id) => ({ id, label: profiles[id] })),
      warnings: check(this.choices).map((w) => ({
        role: w.role,
        variant: w.variant,
        text: vscode.l10n.t("{0} in {1}: {2}:1, needs {3}:1.", (syn as Record<string, string>)[w.role] ?? (win as Record<string, string>)[w.role] ?? w.role, THEME_LABEL[w.variant], w.ratio.toFixed(2), w.min),
      })),
      look: this.choices.look,
      strings: {
        notOnTheme: vscode.l10n.t("You're not using a Stackfizz theme, so changes won't show yet."),
        useNight: vscode.l10n.t("Use Stackfizz Night"),
        useDay: vscode.l10n.t("Use Stackfizz Day"),
        night: vscode.l10n.t("Night"),
        day: vscode.l10n.t("Day"),
        intro: vscode.l10n.t("Changes show in the editor straight away. Cancel puts everything back as it was."),
        presets: vscode.l10n.t("Presets"),
        seed: vscode.l10n.t("Your colour"),
        seedHint: vscode.l10n.t("The whole theme is made from this one colour."),
        deleteTheme: vscode.l10n.t("Delete this theme"),
        make: vscode.l10n.t("Make it yours"),
        makeHint: vscode.l10n.t("Starts from the preset. Hover a row to see what it changes in the preview."),
        syntax: vscode.l10n.t("Syntax"),
        window: vscode.l10n.t("Window"),
        changed: vscode.l10n.t("{0} changed"),
        noChanges: vscode.l10n.t("as the preset"),
        bold: vscode.l10n.t("Bold"),
        italic: vscode.l10n.t("Italic"),
        usePreset: vscode.l10n.t("Use the preset's colour"),
        hexOf: vscode.l10n.t("{0} hex value"),
        clearAll: vscode.l10n.t("Back to the preset"),
        saveName: vscode.l10n.t("Name your theme"),
        saveTheme: vscode.l10n.t("Save as my theme"),
        fix: vscode.l10n.t("Fix"),
        textFonts: vscode.l10n.t("Text & fonts"),
        textHint: vscode.l10n.t("These are editor settings, so they apply with any theme. Reset puts back what you had."),
        font: vscode.l10n.t("Font"),
        myFont: vscode.l10n.t("Keep my font"),
        installed: vscode.l10n.t("Installed"),
        notInstalled: vscode.l10n.t("Not installed on this computer"),
        install: vscode.l10n.t("Install ({0} MB)"),
        afterRestart: vscode.l10n.t("Installed. Close and reopen VS Code to use it."),
        restartNeeded: vscode.l10n.t("installed, restart VS Code"),
        installNote: vscode.l10n.t("Free, open-licence font from its official source, checked before install. No admin rights needed."),
        size: vscode.l10n.t("Font size"),
        lineHeight: vscode.l10n.t("Line height"),
        letterSpacing: vscode.l10n.t("Letter spacing"),
        weight: vscode.l10n.t("Weight"),
        ligatures: vscode.l10n.t("Ligatures (=> and != drawn as one symbol, if the font has them)"),
        tabSize: vscode.l10n.t("Tab size"),
        spaces: vscode.l10n.t("{0} spaces"),
        fixedTabs: vscode.l10n.t("Use this tab size in every file (don't guess from the file)"),
        cursorStyle: vscode.l10n.t("Cursor style"),
        line: vscode.l10n.t("Line"),
        block: vscode.l10n.t("Block"),
        underline: vscode.l10n.t("Underline"),
        cursorWidth: vscode.l10n.t("Cursor width"),
        terminal: vscode.l10n.t("Same font and size in the terminal"),
        myText: vscode.l10n.t("Keep my text settings"),
        more: vscode.l10n.t("More options"),
        currentLine: vscode.l10n.t("Current line"),
        fill: vscode.l10n.t("Fill"),
        border: vscode.l10n.t("Border"),
        both: vscode.l10n.t("Fill and border"),
        off: vscode.l10n.t("Off"),
        bracketPairs: vscode.l10n.t("Coloured bracket pairs"),
        followOs: vscode.l10n.t("Switch between Night and Day with the OS"),
        save: vscode.l10n.t("Save"),
        cancel: vscode.l10n.t("Cancel"),
        reset: vscode.l10n.t("Reset"),
        export: vscode.l10n.t("Export…"),
        import: vscode.l10n.t("Import…"),
      },
    };
    void this.view.webview.postMessage(state);
  }

  private html(webview: vscode.Webview): string {
    const nonce = randomBytes(16).toString("base64");
    const script = webview.asWebviewUri(vscode.Uri.joinPath(this.context.extensionUri, "dist", "webview", "customize.js"));
    const csp = ["default-src 'none'", `style-src 'nonce-${nonce}'`, `script-src 'nonce-${nonce}'`].join("; ");
    return `<!DOCTYPE html>
<html lang="${vscode.env.language}">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<style nonce="${nonce}">
  body { font-family: var(--vscode-font-family); font-size: var(--vscode-font-size); color: var(--vscode-foreground); padding: 4px 12px 0; }
  p { margin: 4px 0 8px; }
  .note { color: var(--vscode-descriptionForeground); font-size: 12px; }
  .row { display: flex; flex-wrap: wrap; gap: 6px 10px; align-items: center; }
  .col { display: grid; gap: 6px; }
  label { display: inline-flex; gap: 6px; align-items: center; cursor: pointer; }
  button { font: inherit; padding: 4px 12px; border: 1px solid var(--vscode-button-border, transparent); cursor: pointer; color: var(--vscode-button-secondaryForeground); background: var(--vscode-button-secondaryBackground); }
  button:hover { background: var(--vscode-button-secondaryHoverBackground); }
  button.primary, button[aria-pressed=true], button[aria-selected=true] { color: var(--vscode-button-foreground); background: var(--vscode-button-background); }
  button.primary:hover { background: var(--vscode-button-hoverBackground); }
  button.small { padding: 1px 8px; }
  input:focus-visible, button:focus-visible, select:focus-visible, summary:focus-visible { outline: 1px solid var(--vscode-focusBorder); outline-offset: 2px; }
  .mode { display: grid; grid-template-columns: 1fr 1fr; margin: 4px 0 10px; }
  .mode button { padding: 5px 0; font-weight: 600; }
  .fold { border-top: 1px solid var(--vscode-widget-border, var(--vscode-panel-border)); }
  .fold > summary { display: flex; gap: 8px; align-items: baseline; padding: 8px 0; cursor: pointer; list-style-position: inside; }
  .fold-title { font-weight: 600; }
  .fold-value { margin-left: auto; color: var(--vscode-descriptionForeground); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 55%; }
  .fold-body { padding: 0 0 12px; display: grid; gap: 8px; }
  .sub { margin: 6px 0 0; font-size: 12px; font-weight: 600; }
  .tabs { display: flex; flex-wrap: wrap; gap: 4px; }
  .tab { padding: 3px 10px; font-weight: 600; color: var(--vscode-foreground); background: transparent; border: 1px solid var(--vscode-widget-border, var(--vscode-panel-border)); }
  .cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 6px; }
  .card { position: relative; display: grid; gap: 4px; padding: 6px; border: 1px solid var(--vscode-widget-border, var(--vscode-panel-border)); cursor: pointer; }
  .card input { position: absolute; opacity: 0; inset: 0; margin: 0; cursor: pointer; }
  .card:has(input:checked) { border-color: var(--vscode-focusBorder); box-shadow: inset 0 0 0 1px var(--vscode-focusBorder); }
  .card:has(input:focus-visible) { outline: 1px solid var(--vscode-focusBorder); outline-offset: 1px; }
  .card strong { font-size: 12.5px; }
  .card small { color: var(--vscode-descriptionForeground); line-height: 1.3; font-size: 11.5px; }
  .card .del { position: absolute; top: 4px; right: 4px; z-index: 1; padding: 0 6px; }
  .thumb { height: 34px; display: grid; grid-template-columns: 7px 14px 1fr; }
  .thumb i { display: block; }
  .thumb .ed { display: flex; flex-direction: column; justify-content: center; gap: 3px; padding-left: 5px; }
  .thumb u { display: block; height: 3px; }
  .field { display: grid; grid-template-columns: minmax(80px, 110px) 1fr; gap: 6px; align-items: center; }
  .field small { grid-column: 2; color: var(--vscode-descriptionForeground); }
  .slider { display: grid; grid-template-columns: minmax(80px, 110px) minmax(100px, 1fr) 48px; gap: 6px; align-items: center; }
  input[type=range] { accent-color: var(--vscode-focusBorder); width: 100%; }
  select { font: inherit; color: var(--vscode-dropdown-foreground); background: var(--vscode-dropdown-background); border: 1px solid var(--vscode-dropdown-border, transparent); padding: 2px 4px; max-width: 100%; }
  input[type=text] { font-family: var(--vscode-editor-font-family); color: var(--vscode-input-foreground); background: var(--vscode-input-background); border: 1px solid var(--vscode-input-border, transparent); padding: 3px 5px; }
  input[type=text][aria-invalid=true] { border-color: var(--vscode-inputValidation-errorBorder); }
  input[type=color] { width: 34px; height: 24px; padding: 0; border: 1px solid var(--vscode-input-border, transparent); background: none; cursor: pointer; }
  .roles { display: grid; gap: 2px; }
  .role { display: grid; grid-template-columns: 1fr 34px 72px auto; gap: 6px; align-items: center; padding: 3px 4px; border: 1px solid transparent; }
  .role:hover, .role:focus-within { border-color: var(--vscode-widget-border, var(--vscode-panel-border)); background: var(--vscode-list-hoverBackground); }
  .role small { display: block; color: var(--vscode-descriptionForeground); font-size: 11px; font-family: var(--vscode-editor-font-family); }
  .role input[type=text] { width: 72px; font-size: 12px; }
  .role.mine > span:first-child::after { content: " •"; color: var(--vscode-focusBorder); }
  .bi { display: flex; gap: 2px; }
  .bi button { padding: 0 6px; }
  /* Mini preview: a tiny VS Code window in the current colours; hovered rows light up their part. */
  .pv { display: grid; grid-template-columns: 8px 40px 1fr; grid-template-rows: 8px 1fr 26px 7px; height: 118px; border: 1px solid var(--vscode-widget-border, transparent); }
  .pv > * { position: relative; }
  .pv .t { grid-column: 1 / -1; } .pv .s { grid-column: 1 / -1; }
  .pv .a { grid-row: 2 / 4; } .pv .b { grid-row: 2 / 4; }
  .pv .code { font: 10.5px/15px var(--vscode-editor-font-family); padding: 2px 6px; white-space: pre; overflow: hidden; }
  .pv .code .cur { display: block; margin: 0 -6px; padding: 0 6px; }
  .pv .acc { position: absolute; left: 48px; bottom: 0; width: 40px; height: 2px; }
  .pv .c { width: 2px; display: inline-block; height: 11px; vertical-align: -2px; }
  .pv .sel { padding: 0 1px; }
  .lit { outline: 2px solid var(--vscode-editorWarning-foreground) !important; outline-offset: -2px; z-index: 2; }
  .tok.lit { outline-offset: 0; }
  .banner { padding: 8px 10px; border-left: 3px solid var(--vscode-editorWarning-foreground); background: var(--vscode-textBlockQuote-background); margin-bottom: 10px; }
  .warn { display: flex; gap: 10px; align-items: center; color: var(--vscode-editorWarning-foreground); }
  .actions { position: sticky; bottom: 0; background: var(--vscode-sideBar-background, var(--vscode-editor-background)); padding: 8px 0; border-top: 1px solid var(--vscode-widget-border, var(--vscode-panel-border)); }
  .spacer { flex: 1; }
  [hidden] { display: none !important; }
</style>
</head>
<body>
<main id="app"></main>
<script nonce="${nonce}" src="${script.toString()}"></script>
</body>
</html>`;
  }
}
