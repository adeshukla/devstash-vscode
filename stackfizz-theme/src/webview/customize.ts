/**
 * Customize panel UI. Built once from the first state, then only updated, so focus, an open colour
 * picker and a dragged slider survive. Text goes in with textContent; colours only through element.style.
 */
import type { Choices, Colours, Effect, Role } from "../lib/palette";
import type { TextChoices } from "../lib/text";
import type { PanelState } from "../lib/panelState";

/** What the panel remembers about its own layout (VS Code keeps it while the view exists). */
interface UiState {
  open: Record<string, boolean>;
  tab?: string;
}
declare function acquireVsCodeApi(): { postMessage(msg: unknown): void; getState(): UiState | undefined; setState(s: UiState): void };
const vscode = acquireVsCodeApi();
const ui: UiState = vscode.getState() ?? { open: { presets: true } };
const saveUi = () => vscode.setState(ui);
const post = (msg: unknown) => vscode.postMessage(msg);
const set = (choices: Partial<Choices>) => post({ type: "set", choices });

let state: PanelState | undefined;
const updaters: Array<(s: PanelState) => void> = [];

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: Array<Node | string>): HTMLElementTagNameMap[K] {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...children);
  return e;
}

/** A collapsible section. `value` shows the current setting in the header, so a closed section still tells you what's chosen. */
function fold(id: string, title: string | ((s: PanelState) => string), value: ((s: PanelState) => string) | undefined, ...children: Node[]): HTMLDetailsElement {
  const name = el("span", { className: "fold-title" });
  const current = el("span", { className: "fold-value" });
  const d = el("details", { className: "fold", open: ui.open[id] ?? false }, el("summary", {}, name, current), el("div", { className: "fold-body" }, ...children));
  d.addEventListener("toggle", () => {
    ui.open[id] = d.open;
    saveUi();
  });
  updaters.push((x) => {
    name.textContent = typeof title === "string" ? title : title(x);
    current.textContent = value ? value(x) : "";
  });
  return d;
}

/** A small heading inside a section. */
const sub = (text: string) => el("h4", { className: "sub", textContent: text });

function radios<T extends string>(name: string, options: Array<[T, string]>, current: (s: PanelState) => T, pick: (v: T) => void): HTMLElement {
  const row = el("div", { className: "row" });
  for (const [value, label] of options) {
    const input = el("input", { type: "radio", name, value });
    input.addEventListener("change", () => input.checked && pick(value));
    updaters.push((s) => (input.checked = current(s) === value));
    row.append(el("label", {}, input, label));
  }
  return row;
}

function checkbox(label: string, current: (s: PanelState) => boolean, pick: (v: boolean) => void): HTMLElement {
  const input = el("input", { type: "checkbox" });
  input.addEventListener("change", () => pick(input.checked));
  updaters.push((s) => (input.checked = current(s)));
  return el("label", {}, input, label);
}

/** Your colours for the variant being edited: a new object, so the patch replaces the whole set. */
function setColour(role: Role, hex: string | undefined): void {
  const s = state!;
  const mine: Colours = { ...s.choices.colours[s.variant] };
  if (hex) mine[role] = hex;
  else delete mine[role];
  set({ colours: { ...s.choices.colours, [s.variant]: mine } });
}

/** Presets as category tabs: only one category's cards are shown at a time. */
function presets(s: PanelState): HTMLElement {
  const tabs = el("div", { className: "tabs" });
  tabs.setAttribute("role", "tablist");
  const panels: HTMLElement[] = [];
  const buttons: HTMLButtonElement[] = [];
  const show = (id: string) => {
    ui.tab = id;
    saveUi();
    s.groups.forEach((g, i) => {
      buttons[i]!.setAttribute("aria-selected", String(g.id === id));
      buttons[i]!.tabIndex = g.id === id ? 0 : -1;
      panels[i]!.hidden = g.id !== id;
    });
  };
  s.groups.forEach((g, i) => {
    const tab = el("button", { className: "tab", textContent: g.label, id: `tab-${g.id}` });
    tab.setAttribute("role", "tab");
    tab.addEventListener("click", () => show(g.id));
    tab.addEventListener("keydown", (e) => {
      const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!step) return;
      const next = s.groups[(i + step + s.groups.length) % s.groups.length]!;
      show(next.id);
      document.getElementById(`tab-${next.id}`)!.focus();
    });
    buttons.push(tab);
    tabs.append(tab);
    const cards = el("div", { className: "cards" });
    cards.setAttribute("role", "tabpanel");
    cards.setAttribute("aria-labelledby", `tab-${g.id}`);
    for (const look of g.looks) {
      const input = el("input", { type: "radio", name: "look", value: look.id });
      input.addEventListener("change", () => input.checked && post({ type: "look", look: look.id }));
      const strip = el("span", { className: "strip" });
      strip.setAttribute("aria-hidden", "true");
      updaters.push((x) => {
        input.checked = x.choices.look === look.id;
        const now = x.groups.flatMap((y) => y.looks).find((y) => y.id === look.id)!;
        strip.replaceChildren(
          ...now.strip.map((c) => {
            const i = el("i");
            i.style.background = c;
            return i;
          }),
        );
      });
      cards.append(el("label", { className: "card", title: look.hint }, input, el("strong", { textContent: look.label }), strip, el("small", { textContent: look.hint })));
    }
    panels.push(cards);
  });
  const start = ui.tab && s.groups.some((g) => g.id === ui.tab) ? ui.tab : (s.groups.find((g) => g.looks.some((l) => l.id === s.choices.look)) ?? s.groups[0]!).id;
  queueMicrotask(() => show(start));
  return el("div", { className: "col" }, tabs, ...panels);
}

function accentRow(s: PanelState): HTMLElement {
  const row = el("div", { className: "row" });
  const own = el("input", { type: "radio", name: "accent", value: "look" });
  own.addEventListener("change", () => own.checked && set({ accent: "look" }));
  updaters.push((x) => (own.checked = x.choices.accent === "look"));
  row.append(el("label", {}, own, s.strings.presetAccent!));
  for (const a of s.accents) {
    const input = el("input", { type: "radio", name: "accent", value: a.id });
    const sw = el("span", { className: "swatch" });
    input.addEventListener("change", () => input.checked && set({ accent: a.id }));
    updaters.push((x) => {
      input.checked = x.choices.accent === a.id;
      sw.style.background = x.accents.find((y) => y.id === a.id)!.colour;
    });
    row.append(el("label", {}, input, sw, a.label));
  }
  return row;
}

function colourRows(s: PanelState): HTMLElement {
  const col = el("div", { className: "col" });
  for (const r of s.roles) {
    const picker = el("input", { type: "color", id: `pick-${r.id}` });
    const hex = el("input", { type: "text", spellcheck: false, maxLength: 7 });
    const src = el("span", { className: "src" });
    const undo = el("button", { className: "small", textContent: "↺" });
    const row = el("div", { className: "colour" }, el("label", { htmlFor: `pick-${r.id}`, textContent: r.label }), picker, hex, undo, src);
    picker.addEventListener("input", () => setColour(r.id, picker.value));
    hex.addEventListener("change", () => {
      const ok = /^#[0-9a-fA-F]{6}$/.test(hex.value);
      hex.setAttribute("aria-invalid", String(!ok));
      if (ok) setColour(r.id, hex.value.toLowerCase());
    });
    undo.addEventListener("click", () => setColour(r.id, undefined));
    updaters.push((x) => {
      const now = x.roles.find((y) => y.id === r.id)!;
      const value = now.colour.slice(0, 7);
      if (document.activeElement !== picker) picker.value = value;
      if (document.activeElement !== hex) {
        hex.value = value;
        hex.setAttribute("aria-invalid", "false");
      }
      hex.setAttribute("aria-label", x.strings.hexOf!.replace("{0}", now.label));
      undo.title = x.strings.usePreset!;
      undo.setAttribute("aria-label", `${x.strings.usePreset!}: ${now.label}`);
      undo.hidden = !now.mine;
      row.classList.toggle("mine", now.mine);
      src.textContent = now.mine ? x.strings.yours! : x.strings.fromPreset!;
    });
    col.append(row);
  }
  const clear = el("button", { className: "small", textContent: s.strings.clearAll! });
  clear.addEventListener("click", () => set({ colours: { ...state!.choices.colours, [state!.variant]: {} } }));
  updaters.push((x) => (clear.hidden = !x.roles.some((r) => r.mine)));
  col.append(el("div", { className: "row" }, clear));
  return col;
}

function sliders(s: PanelState): HTMLElement {
  const col = el("div", { className: "col" });
  for (const e of s.effects) {
    const input = el("input", { type: "range", min: "0", max: "100", step: "5", id: `fx-${e.id}` });
    const out = el("output", {});
    input.addEventListener("input", () => {
      out.value = input.value;
      set({ effects: { ...state!.choices.effects, [e.id as Effect]: Number(input.value) } });
    });
    updaters.push((x) => {
      if (document.activeElement !== input) input.value = String(x.choices.effects[e.id]);
      out.value = String(x.choices.effects[e.id]);
    });
    col.append(el("div", { className: "slider" }, el("label", { htmlFor: `fx-${e.id}`, textContent: e.label }), input, out, el("small", { textContent: e.hint })));
  }
  const back = el("button", { className: "small", textContent: s.strings.presetEffects! });
  back.addEventListener("click", () => post({ type: "presetEffects" }));
  col.append(el("div", { className: "row" }, back));
  return col;
}

/** Is a font installed? Compare text widths against generic fallbacks (no permission or network needed). */
function hasFont(family: string): boolean {
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) return false;
  const sample = "mmmmmmmmmmlli10OO@#";
  return ["monospace", "serif", "sans-serif"].some((base) => {
    ctx.font = `72px ${base}`;
    const width = ctx.measureText(sample).width;
    ctx.font = `72px "${family}", ${base}`;
    return ctx.measureText(sample).width !== width;
  });
}

const setText = (patch: Partial<TextChoices>) => set({ text: { ...state!.choices.text, ...patch } });

function textSection(s: PanelState): HTMLElement {
  const str = s.strings;
  const col = el("div", { className: "col" }, el("p", { className: "note", textContent: str.textHint! }));

  const profiles = el("div", { className: "row" });
  for (const p of s.profiles) {
    const b = el("button", { className: "small", textContent: p.label });
    b.addEventListener("click", () => post({ type: "profile", profile: p.id }));
    profiles.append(b);
  }
  col.append(profiles);

  const installed = Object.fromEntries(s.fonts.map((f) => [f.id, hasFont(f.family) || (!!f.also && hasFont(f.also))]));
  const select = el("select", { id: "font" });
  select.append(el("option", { value: "", textContent: str.myFont! }));
  const options = s.fonts.map((f) => el("option", { value: f.id }));
  select.append(...options);
  updaters.push((x) =>
    x.fonts.forEach((f, i) => {
      const status = installed[f.id] ? "" : f.onDisk ? ` (${x.strings.restartNeeded!})` : ` (${x.strings.notInstalled!.toLowerCase()})`;
      options[i]!.textContent = f.family + status;
    }),
  );
  const fontNote = el("small", {});
  const installBtn = el("button", { className: "small" });
  installBtn.addEventListener("click", () => post({ type: "installFont", font: state!.choices.text.font }));
  const installNote = el("small", { textContent: str.installNote! });
  select.addEventListener("change", () => setText({ font: (select.value || undefined) as TextChoices["font"] }));
  updaters.push((x) => {
    select.value = x.choices.text.font ?? "";
    const f = x.fonts.find((y) => y.id === x.choices.text.font);
    fontNote.textContent = !f ? "" : installed[f.id] ? [x.strings.installed!, f.note].filter(Boolean).join(" · ") : f.onDisk ? x.strings.afterRestart! : x.strings.notInstalled!;
    const canInstall = !!f && !installed[f.id] && !f.onDisk && !!f.installMb;
    installBtn.hidden = installNote.hidden = !canInstall;
    if (f?.installMb) installBtn.textContent = x.strings.install!.replace("{0}", f.installMb);
  });
  col.append(el("div", { className: "field" }, el("label", { htmlFor: "font", textContent: str.font! }), select, fontNote, el("span"), el("div", { className: "row" }, installBtn, installNote)));

  const sliders: Array<[keyof TextChoices, string, number, number, number, number, string]> = [
    ["size", str.size!, 10, 28, 1, 14, "px"],
    ["lineHeight", str.lineHeight!, 1, 2.2, 0.05, 1.5, "×"],
    ["letterSpacing", str.letterSpacing!, -1, 2, 0.1, 0, "px"],
    ["weight", str.weight!, 300, 700, 100, 400, ""],
  ];
  for (const [key, label, min, max, step, fallback, unit] of sliders) {
    const input = el("input", { type: "range", min: String(min), max: String(max), step: String(step), id: `tx-${key}` });
    const out = el("output", {});
    input.addEventListener("input", () => setText({ [key]: Number((Math.round(Number(input.value) / step) * step).toFixed(2)) } as Partial<TextChoices>));
    updaters.push((x) => {
      const v = x.choices.text[key] as number | undefined;
      if (document.activeElement !== input) input.value = String(v ?? fallback);
      out.value = v === undefined ? "–" : `${Number(v.toFixed(2))}${unit}`;
    });
    col.append(el("div", { className: "slider" }, el("label", { htmlFor: `tx-${key}`, textContent: label }), input, out));
  }

  const lig = el("input", { type: "checkbox" });
  lig.addEventListener("change", () => setText({ ligatures: lig.checked }));
  updaters.push((x) => (lig.checked = x.choices.text.ligatures ?? false));
  col.append(el("label", {}, lig, str.ligatures!));

  const tabs = el("div", { className: "row" });
  for (const n of [2, 4, 8] as const) {
    const b = el("button", { className: "small", textContent: str.spaces!.replace("{0}", String(n)) });
    b.addEventListener("click", () => setText({ tabSize: n }));
    updaters.push((x) => b.setAttribute("aria-pressed", String(x.choices.text.tabSize === n)));
    tabs.append(b);
  }
  col.append(el("div", { className: "field" }, el("span", { textContent: str.tabSize! }), tabs));
  const fixed = el("input", { type: "checkbox" });
  fixed.addEventListener("change", () => setText({ fixedTabs: fixed.checked }));
  updaters.push((x) => (fixed.checked = x.choices.text.fixedTabs ?? false));
  col.append(el("label", {}, fixed, str.fixedTabs!));

  const cursors = el("div", { className: "row" });
  for (const [style, label] of [["line", str.line!], ["block", str.block!], ["underline", str.underline!]] as const) {
    const b = el("button", { className: "small", textContent: label });
    b.addEventListener("click", () => setText({ cursorStyle: style }));
    updaters.push((x) => b.setAttribute("aria-pressed", String(x.choices.text.cursorStyle === style)));
    cursors.append(b);
  }
  const width = el("input", { type: "range", min: "1", max: "5", step: "1", id: "tx-cursorWidth" });
  width.addEventListener("input", () => setText({ cursorWidth: Number(width.value) }));
  const widthRow = el("div", { className: "slider" }, el("label", { htmlFor: "tx-cursorWidth", textContent: str.cursorWidth! }), width, el("output", {}));
  updaters.push((x) => {
    widthRow.hidden = x.choices.text.cursorStyle !== "line";
    if (document.activeElement !== width) width.value = String(x.choices.text.cursorWidth ?? 2);
    widthRow.querySelector("output")!.value = `${x.choices.text.cursorWidth ?? 2}px`;
  });
  col.append(el("div", { className: "field" }, el("span", { textContent: str.cursorStyle! }), cursors), widthRow);

  const term = el("input", { type: "checkbox" });
  term.addEventListener("change", () => setText({ terminal: term.checked }));
  updaters.push((x) => (term.checked = x.choices.text.terminal ?? false));
  col.append(el("label", {}, term, str.terminal!));

  const mine = el("button", { className: "small", textContent: str.myText! });
  mine.addEventListener("click", () => set({ text: {} }));
  updaters.push((x) => (mine.hidden = Object.keys(x.choices.text).length === 0));
  col.append(el("div", { className: "row" }, mine));
  return col;
}

function seedRow(s: PanelState): HTMLElement {
  const picker = el("input", { type: "color", id: "seed" });
  picker.addEventListener("input", () => set({ seed: { ...state!.choices.seed, [state!.variant]: picker.value } }));
  const row = el("div", { className: "field" }, el("label", { htmlFor: "seed", textContent: s.strings.seed! }), picker, el("small", { textContent: s.strings.seedHint! }));
  updaters.push((x) => {
    row.hidden = x.choices.look !== "tonal";
    if (document.activeElement !== picker) picker.value = x.choices.seed[x.variant];
  });
  return row;
}

function build(s: PanelState): void {
  const str = s.strings;
  const app = document.getElementById("app")!;

  const banner = el("div", { className: "banner" }, el("p", { textContent: str.notOnTheme! }));
  const useNight = el("button", { className: "primary", textContent: str.useNight! });
  const useDay = el("button", { textContent: str.useDay! });
  useNight.addEventListener("click", () => post({ type: "useTheme", variant: "night" }));
  useDay.addEventListener("click", () => post({ type: "useTheme", variant: "day" }));
  banner.append(el("div", { className: "row" }, useNight, useDay));
  updaters.push((x) => (banner.hidden = x.onStackfizz));

  // Contrast warnings only appear when one of your colours is hard to read, and always near the top.
  const checkList = el("div", { className: "col" });
  checkList.setAttribute("aria-live", "polite");
  updaters.push((x) =>
    checkList.replaceChildren(
      ...x.warnings.map((w) => {
        const fix = el("button", { className: "small", textContent: x.strings.fix! });
        fix.addEventListener("click", () => post({ type: "fix", role: w.role, variant: w.variant }));
        return el("div", { className: "warn" }, el("span", { textContent: w.text }), fix);
      }),
    ),
  );

  const lookName = (x: PanelState) => x.groups.flatMap((g) => g.looks).find((l) => l.id === x.choices.look)?.label ?? "";
  const accentName = (x: PanelState) => (x.choices.accent === "look" ? x.strings.presetAccent! : (x.accents.find((a) => a.id === x.choices.accent)?.label ?? ""));
  const mineCount = (x: PanelState) => {
    const n = x.roles.filter((r) => r.mine).length;
    return n ? x.strings.changed!.replace("{0}", String(n)) : x.strings.fromPreset!;
  };
  const fontName = (x: PanelState) => x.fonts.find((f) => f.id === x.choices.text.font)?.family ?? x.strings.myFont!;

  const action = (label: string, type: string, primary = false) => {
    const b = el("button", { textContent: label, className: primary ? "primary" : "" });
    b.addEventListener("click", () => post({ type }));
    return b;
  };

  app.append(
    banner,
    checkList,
    fold("presets", str.presets!, lookName, presets(s), seedRow(s)),
    fold("accent", str.accent!, accentName, accentRow(s)),
    fold("colours", (x) => x.strings.colours!, mineCount, el("p", { className: "note", textContent: str.coloursHint! }), colourRows(s)),
    fold("effects", str.effects!, undefined, sliders(s)),
    fold("text", str.textFonts!, fontName, textSection(s)),
    fold(
      "more",
      str.more!,
      undefined,
      sub(str.contrast!),
      radios("contrast", [["soft", str.lower!], ["standard", str.standard!], ["high", str.higher!]], (x) => x.choices.contrast, (v) => set({ contrast: v })),
      sub(str.currentLine!),
      radios("line", [["fill", str.fill!], ["border", str.border!], ["both", str.both!], ["off", str.off!]], (x) => x.choices.lineHighlight, (v) => set({ lineHighlight: v })),
      sub(str.textStyle!),
      el(
        "div",
        { className: "col" },
        checkbox(str.italicComments!, (x) => x.choices.italicComments, (v) => set({ italicComments: v })),
        checkbox(str.italicKeywords!, (x) => x.choices.italicKeywords, (v) => set({ italicKeywords: v })),
        checkbox(str.boldKeywords!, (x) => x.choices.boldKeywords, (v) => set({ boldKeywords: v })),
      ),
      sub(str.details!),
      el(
        "div",
        { className: "col" },
        checkbox(str.bracketPairs!, (x) => x.choices.bracketPairs, (v) => set({ bracketPairs: v })),
        checkbox(str.followOs!, (x) => x.followOs, (on) => post({ type: "followOs", on })),
      ),
    ),
    el("p", { className: "note", textContent: str.intro! }),
    el("div", { className: "row actions" }, action(str.save!, "save", true), action(str.cancel!, "cancel"), el("span", { className: "spacer" }), action(str.reset!, "reset"), action(str.export!, "export"), action(str.import!, "import")),
  );
}

window.addEventListener("message", (e: MessageEvent<PanelState>) => {
  if (e.data?.type !== "state") return;
  if (!state) build(e.data);
  state = e.data;
  for (const u of updaters) u(state);
});
post({ type: "ready" });
