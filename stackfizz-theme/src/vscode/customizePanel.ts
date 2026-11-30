import * as vscode from "vscode";
import { randomBytes } from "node:crypto";
import {
  ACCENTS, ACCENT_IDS, DEFAULTS, EFFECTS, GROUPS, LOOKS, ROLES, THEME_LABEL, applyPreset, buildTheme, check, tonalBase,
  type AccentId, type Choices, type Effect, type GroupId, type LookId, type Role, type Variant,
} from "../lib/palette";
import type { PanelState } from "../lib/panelState";
import { THEME, applyChoices, followsOs, reset, restore, setFollowOs, takeSnapshot, type Snapshot, type Store } from "../lib/settings";
import { CATALOG } from "../lib/fontCatalog";
import { existsSync } from "node:fs";
import { onDisk, totalSize } from "../lib/fontInstall";
import { FONTS, PROFILES, applyText, restoreText, type Originals, type ProfileId } from "../lib/text";
import { currentEnv, installFont } from "./fontInstaller";
import { MAX_LOOK_BYTES, exportLook, importLook, parseMessage, parseStoredChoices, withChoices, type PanelMessage } from "../lib/validate";

export const CHOICES_KEY = "devstack.theme.choices";
/** Text settings the user had before we changed them (see lib/text.ts). */
export const ORIGINALS_KEY = "devstack.theme.textOriginals";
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

/** Asks, then removes only our keys and puts text settings back. Returns true when it reset. */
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
    modern: vscode.l10n.t("Modern"),
    calm: vscode.l10n.t("Calm"),
    warm: vscode.l10n.t("Warm"),
    focused: vscode.l10n.t("Focused"),
    accessible: vscode.l10n.t("Accessible"),
    yours: vscode.l10n.t("Yours"),
  };
}

function lookTexts(): Record<LookId, [string, string]> {
  return {
    glass: [vscode.l10n.t("Glass"), vscode.l10n.t("Cool layers, see-through highlights. A safe default.")],
    liquid: [vscode.l10n.t("Liquid Glass"), vscode.l10n.t("Very light highlights, white glass edges, floating widgets.")],
    aurora: [vscode.l10n.t("Aurora"), vscode.l10n.t("Two accent hues across the frame, like a gradient of panels.")],
    bento: [vscode.l10n.t("Bento"), vscode.l10n.t("Every part of the window framed like its own card.")],
    iridescent: [vscode.l10n.t("Iridescent"), vscode.l10n.t("Holographic: cool slate with shifting teal, pink and violet.")],
    midnight: [vscode.l10n.t("Midnight Gold"), vscode.l10n.t("Deep navy with warm gold. Elegant and calm.")],
    soft: [vscode.l10n.t("Soft"), vscode.l10n.t("One calm surface, no borders, depth only from shadows.")],
    frost: [vscode.l10n.t("Frost"), vscode.l10n.t("Icy blues and greys, low saturation. Easy on tired eyes.")],
    forest: [vscode.l10n.t("Forest"), vscode.l10n.t("Deep greens and earthy tones. Calm, natural, low glare.")],
    ocean: [vscode.l10n.t("Ocean"), vscode.l10n.t("Deep teal water with coral highlights.")],
    graphite: [vscode.l10n.t("Graphite"), vscode.l10n.t("Pure neutral greys, one blue accent. Nothing competes with your code.")],
    matcha: [vscode.l10n.t("Matcha"), vscode.l10n.t("Soft green tea and cream. Fresh, gentle, light-first.")],
    clay: [vscode.l10n.t("Clay"), vscode.l10n.t("Warm and bold: strong cursor and selection.")],
    ember: [vscode.l10n.t("Ember"), vscode.l10n.t("No blue at all: warm amber light for late-night coding.")],
    espresso: [vscode.l10n.t("Espresso"), vscode.l10n.t("Coffee browns with sage and berry. Cosy, not sleepy.")],
    sepia: [vscode.l10n.t("Sepia"), vscode.l10n.t("Book-like paper and ink. Great for long reading.")],
    sakura: [vscode.l10n.t("Sakura"), vscode.l10n.t("Soft pinks and plums, light-first. Friendly and fresh.")],
    velvet: [vscode.l10n.t("Velvet"), vscode.l10n.t("Deep wine and plum with rose gold. Rich and moody.")],
    dune: [vscode.l10n.t("Dune"), vscode.l10n.t("Sun-washed sand and terracotta. Bright days, warm nights.")],
    paper: [vscode.l10n.t("Paper"), vscode.l10n.t("Flat ink on paper, bold keywords, one accent.")],
    brutal: [vscode.l10n.t("Neo-brutal"), vscode.l10n.t("Hard borders, loud flat colour blocks, no shadows.")],
    phosphor: [vscode.l10n.t("Phosphor"), vscode.l10n.t("Retro terminal green on black. Pure focus.")],
    clearsight: [vscode.l10n.t("Clear Sight"), vscode.l10n.t("Colour-blind safe: blue, orange and yellow, never red against green.")],
    ink: [vscode.l10n.t("High Ink"), vscode.l10n.t("Maximum contrast (7:1 and up) for low vision or bright rooms.")],
    tonal: [vscode.l10n.t("From your colour"), vscode.l10n.t("Pick one colour; the whole theme is made from it, readable by design.")],
  };
}

function accentLabels(): Record<AccentId, string> {
  return {
    sky: vscode.l10n.t("Sky"),
    sea: vscode.l10n.t("Sea"),
    moss: vscode.l10n.t("Moss"),
    gold: vscode.l10n.t("Gold"),
    amber: vscode.l10n.t("Amber"),
    coral: vscode.l10n.t("Coral"),
    rose: vscode.l10n.t("Rose"),
    iris: vscode.l10n.t("Iris"),
  };
}

function roleLabels(): Record<Role, string> {
  return {
    bg: vscode.l10n.t("Background"),
    fg: vscode.l10n.t("Text"),
    accent: vscode.l10n.t("Accent"),
    cursor: vscode.l10n.t("Cursor"),
    sel: vscode.l10n.t("Selection"),
    kw: vscode.l10n.t("Keywords"),
    fn: vscode.l10n.t("Functions"),
    str: vscode.l10n.t("Strings"),
    comment: vscode.l10n.t("Comments"),
  };
}

function effectTexts(): Record<Effect, [string, string]> {
  return {
    depth: [vscode.l10n.t("Depth"), vscode.l10n.t("How far panels and floating widgets stand apart")],
    glow: [vscode.l10n.t("Glow"), vscode.l10n.t("How bright the hairline borders are")],
    tint: [vscode.l10n.t("Tint"), vscode.l10n.t("How much the accent colours the side bar, title and status bar")],
    clear: [vscode.l10n.t("See-through"), vscode.l10n.t("How strong selections and highlights are")],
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

/**
 * The Stackfizz Theme side view (activity bar). Every change is written to user settings at once (that
 * is how it shows live). Cancel puts back the snapshot taken when the view opened or was last saved.
 */
export class CustomizeView implements vscode.WebviewViewProvider {
  private view: vscode.WebviewView | undefined;
  private choices: Choices;
  private originals: Originals;
  private saved!: { snapshot: Snapshot; choices: Choices; originals: Originals };
  private writes: Promise<void> = Promise.resolve();
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly context: vscode.ExtensionContext) {
    this.choices = storedChoices(context);
    this.originals = storedOriginals(context);
  }

  /** Opens the view (the Customize command and the activity bar icon both land here). */
  static reveal(): Thenable<unknown> {
    return vscode.commands.executeCommand(`${VIEW_ID}.focus`);
  }

  resolveWebviewView(view: vscode.WebviewView): void {
    this.view = view;
    this.choices = storedChoices(this.context);
    this.originals = storedOriginals(this.context);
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
        if (await installFont(msg.font)) {
          this.change({ ...this.choices, text: { ...this.choices.text, font: msg.font } });
        }
        return;
      case "presetEffects":
        return this.change({ ...this.choices, effects: { ...LOOKS[this.choices.look].effects } });
      case "fix": {
        const w = check(this.choices).find((x) => x.role === msg.role && x.variant === msg.variant);
        if (!w) return;
        const colours = { ...this.choices.colours, [msg.variant]: { ...this.choices.colours[msg.variant], [msg.role]: w.fix } };
        return this.change({ ...this.choices, colours });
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
    const roles = roleLabels();
    const accents = accentLabels();
    const effects = effectTexts();
    const profiles = profileLabels();
    const mine = this.choices.colours[variant];
    const env = currentEnv();
    const state: PanelState = {
      type: "state",
      choices: this.choices,
      variant,
      onStackfizz: this.onStackfizz(),
      followOs: followsOs(userSettings),
      groups: GROUPS.map(([g, ids]) => ({
        id: g,
        label: groups[g],
        looks: ids.map((id) => {
          const b = LOOKS[id].tonal ? tonalBase(this.choices.seed[variant], variant) : LOOKS[id][variant];
          return { id, label: looks[id][0], hint: looks[id][1], strip: [b.bg, b.syntax.kw, b.syntax.fn, b.syntax.str, b.accent] };
        }),
      })),
      accents: ACCENT_IDS.map((id) => ({ id, label: accents[id], colour: ACCENTS[id][variant] })),
      roles: ROLES.map((id) => ({ id, label: roles[id], colour: theme.roles[id], mine: !!mine[id] })),
      effects: EFFECTS.map((id) => ({ id, label: effects[id][0], hint: effects[id][1] })),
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
        text: vscode.l10n.t("{0} in {1}: {2}:1, needs {3}:1.", roles[w.role], THEME_LABEL[w.variant], w.ratio.toFixed(2), w.min),
      })),
      strings: {
        notOnTheme: vscode.l10n.t("You're not using a Stackfizz theme, so changes won't show yet."),
        useNight: vscode.l10n.t("Use Stackfizz Night"),
        useDay: vscode.l10n.t("Use Stackfizz Day"),
        intro: vscode.l10n.t("Changes show in the editor straight away. Cancel puts everything back as it was."),
        presets: vscode.l10n.t("Presets"),
        seed: vscode.l10n.t("Your colour"),
        seedHint: vscode.l10n.t("The whole theme is made from this one colour."),
        accent: vscode.l10n.t("Accent"),
        presetAccent: vscode.l10n.t("Preset's own"),
        colours: vscode.l10n.t("Your colours for {0}", THEME_LABEL[variant]),
        coloursHint: vscode.l10n.t("Your colours sit on top of the preset, so switching presets keeps them."),
        fromPreset: vscode.l10n.t("from preset"),
        yours: vscode.l10n.t("yours"),
        usePreset: vscode.l10n.t("Use the preset's colour"),
        clearAll: vscode.l10n.t("Clear all"),
        hexOf: vscode.l10n.t("{0} hex value"),
        effects: vscode.l10n.t("Effects"),
        presetEffects: vscode.l10n.t("This preset's defaults"),
        textFonts: vscode.l10n.t("Text & fonts"),
        textHint: vscode.l10n.t("These are editor settings, so they apply with any theme. Reset puts back what you had."),
        font: vscode.l10n.t("Font"),
        myFont: vscode.l10n.t("Keep my font"),
        installed: vscode.l10n.t("Installed"),
        notInstalled: vscode.l10n.t("Not installed on this computer"),
        install: vscode.l10n.t("Install ({0} MB)"),
        afterRestart: vscode.l10n.t("Installed. Close and reopen VS Code to use it."),
        restartNeeded: vscode.l10n.t("installed, restart VS Code"),
        changed: vscode.l10n.t("{0} changed"),
        more: vscode.l10n.t("More options"),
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
        contrast: vscode.l10n.t("Contrast"),
        lower: vscode.l10n.t("Lower"),
        standard: vscode.l10n.t("Standard"),
        higher: vscode.l10n.t("Higher"),
        currentLine: vscode.l10n.t("Current line"),
        fill: vscode.l10n.t("Fill"),
        border: vscode.l10n.t("Border"),
        both: vscode.l10n.t("Fill and border"),
        off: vscode.l10n.t("Off"),
        textStyle: vscode.l10n.t("Text style"),
        italicComments: vscode.l10n.t("Italic comments"),
        italicKeywords: vscode.l10n.t("Italic keywords"),
        boldKeywords: vscode.l10n.t("Bold keywords"),
        details: vscode.l10n.t("Details"),
        bracketPairs: vscode.l10n.t("Coloured bracket pairs"),
        followOs: vscode.l10n.t("Switch between Night and Day with the OS"),
        fix: vscode.l10n.t("Fix"),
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
  p { margin: 4px 0 10px; }
  .note { color: var(--vscode-descriptionForeground); }
  fieldset { border: 0; border-top: 1px solid var(--vscode-widget-border, var(--vscode-panel-border)); margin: 0; padding: 10px 0 12px; min-width: 0; }
  legend { font-weight: 600; padding: 0 8px 0 0; }
  .row { display: flex; flex-wrap: wrap; gap: 6px 12px; align-items: center; }
  .col { display: grid; gap: 6px; }
  label { display: inline-flex; gap: 6px; align-items: center; cursor: pointer; }
  .fold { border-top: 1px solid var(--vscode-widget-border, var(--vscode-panel-border)); }
  .fold > summary { display: flex; gap: 8px; align-items: baseline; padding: 8px 0; cursor: pointer; list-style-position: inside; }
  .fold > summary:focus-visible { outline: 1px solid var(--vscode-focusBorder); outline-offset: 1px; }
  .fold-title { font-weight: 600; }
  .fold-value { margin-left: auto; color: var(--vscode-descriptionForeground); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 55%; }
  .fold-body { padding: 0 0 12px; display: grid; gap: 8px; }
  .sub { margin: 6px 0 0; font-size: 12px; font-weight: 600; }
  .tabs { display: flex; flex-wrap: wrap; gap: 4px; }
  .tab { padding: 3px 10px; font-weight: 600; color: var(--vscode-foreground); background: transparent; border: 1px solid var(--vscode-widget-border, var(--vscode-panel-border)); }
  .tab:hover { background: var(--vscode-list-hoverBackground); }
  .tab[aria-selected=true] { color: var(--vscode-button-foreground); background: var(--vscode-button-background); border-color: var(--vscode-button-background); }
  .cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 4px; }
  .card { position: relative; display: grid; grid-template-columns: 1fr auto; gap: 0 8px; padding: 5px 8px; border: 1px solid var(--vscode-widget-border, var(--vscode-panel-border)); }
  .card input { position: absolute; opacity: 0; inset: 0; margin: 0; cursor: pointer; }
  .card small { grid-column: 1 / -1; color: var(--vscode-descriptionForeground); line-height: 1.3; }
  .card:has(input:checked) { border-color: var(--vscode-focusBorder); background: var(--vscode-list-inactiveSelectionBackground); }
  .card:has(input:focus-visible) { outline: 1px solid var(--vscode-focusBorder); outline-offset: 1px; }
  .strip { display: flex; height: 12px; align-self: center; }
  .strip i { display: block; width: 9px; height: 12px; }
  .swatch { display: block; width: 14px; height: 14px; border: 1px solid var(--vscode-widget-border, transparent); }
  .colour { display: grid; grid-template-columns: minmax(80px, 110px) 36px 84px auto 1fr; gap: 6px; align-items: center; }
  .src { color: var(--vscode-descriptionForeground); font-size: 12px; }
  .mine .src { color: var(--vscode-foreground); font-weight: 600; }
  .slider { display: grid; grid-template-columns: minmax(80px, 110px) minmax(100px, 1fr) 48px; gap: 6px; align-items: center; }
  .slider small { grid-column: 2 / 4; color: var(--vscode-descriptionForeground); margin-top: -4px; }
  .field { display: grid; grid-template-columns: minmax(80px, 110px) 1fr; gap: 6px; align-items: center; }
  .field small { grid-column: 2; color: var(--vscode-descriptionForeground); }
  input[type=range] { accent-color: var(--vscode-focusBorder); width: 100%; }
  select { font: inherit; color: var(--vscode-dropdown-foreground); background: var(--vscode-dropdown-background); border: 1px solid var(--vscode-dropdown-border, transparent); padding: 2px 4px; max-width: 100%; }
  input[type=text] { font-family: var(--vscode-editor-font-family); width: 84px; color: var(--vscode-input-foreground); background: var(--vscode-input-background); border: 1px solid var(--vscode-input-border, transparent); padding: 2px 4px; }
  input[type=text][aria-invalid=true] { border-color: var(--vscode-inputValidation-errorBorder); }
  input[type=color] { width: 36px; height: 24px; padding: 0; border: 1px solid var(--vscode-input-border, transparent); background: none; cursor: pointer; }
  input:focus-visible, button:focus-visible, select:focus-visible { outline: 1px solid var(--vscode-focusBorder); outline-offset: 2px; }
  button { font: inherit; padding: 4px 12px; border: 1px solid var(--vscode-button-border, transparent); cursor: pointer; color: var(--vscode-button-secondaryForeground); background: var(--vscode-button-secondaryBackground); }
  button:hover { background: var(--vscode-button-secondaryHoverBackground); }
  button.primary, button[aria-pressed=true] { color: var(--vscode-button-foreground); background: var(--vscode-button-background); }
  button.primary:hover { background: var(--vscode-button-hoverBackground); }
  button.small { padding: 1px 8px; }
  .banner { padding: 8px 10px; border-left: 3px solid var(--vscode-editorWarning-foreground); background: var(--vscode-textBlockQuote-background); margin-bottom: 10px; }
  .warn { display: flex; gap: 10px; align-items: center; color: var(--vscode-editorWarning-foreground); }
  .ok { color: var(--vscode-testing-iconPassed); }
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
