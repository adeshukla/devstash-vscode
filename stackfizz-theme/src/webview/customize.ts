/**
 * The Stackfizz Theme panel. Built once from the first state, then only updated, so focus, an open
 * colour picker and a dragged slider survive. Text goes in with textContent; colours only through
 * element.style.
 */
import type { Choices, Colours, Role, SyntaxRole } from "../lib/palette";
import type { TextChoices } from "../lib/text";
import type { PanelState } from "../lib/panelState";

/** What the panel remembers about its own layout (VS Code keeps it while the view exists). */
interface UiState {
  open: Record<string, boolean>;
  tab?: string;
  edit?: "syntax" | "window";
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

/** A collapsible section; `value` shows the current setting in the header, so a closed section still says what's chosen. */
function fold(id: string, title: string, value: ((s: PanelState) => string) | undefined, ...children: Node[]): HTMLDetailsElement {
  const current = el("span", { className: "fold-value" });
  const d = el("details", { className: "fold", open: ui.open[id] ?? false }, el("summary", {}, el("span", { className: "fold-title", textContent: title }), current), el("div", { className: "fold-body" }, ...children));
  d.addEventListener("toggle", () => {
    ui.open[id] = d.open;
    saveUi();
  });
  if (value) updaters.push((x) => (current.textContent = value(x)));
  return d;
}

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

/** A row of buttons that act as tabs (one pressed at a time), with arrow-key movement. */
function tabRow<T extends string>(items: Array<[T, string]>, current: () => T, pick: (v: T) => void, cls = "tab"): HTMLElement {
  const row = el("div", { className: "tabs" });
  row.setAttribute("role", "tablist");
  const buttons = items.map(([id, label], i) => {
    const b = el("button", { className: cls, textContent: label });
    b.setAttribute("role", "tab");
    b.addEventListener("click", () => pick(id));
    b.addEventListener("keydown", (e) => {
      const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!step) return;
      const next = items[(i + step + items.length) % items.length]!;
      pick(next[0]);
      buttons[(i + step + items.length) % items.length]!.focus();
    });
    return b;
  });
  const sync = () => buttons.forEach((b, i) => {
    const on = items[i]![0] === current();
    b.setAttribute("aria-selected", String(on));
    b.tabIndex = on ? 0 : -1;
  });
  updaters.push(sync);
  row.append(...buttons);
  return row;
}

function thumb(colours: string[]): HTMLElement {
  const [frame, side, editor, ...syntax] = colours;
  const t = el("span", { className: "thumb" });
  t.setAttribute("aria-hidden", "true");
  const a = el("i"), b = el("i"), e = el("span", { className: "ed" });
  a.style.background = frame!;
  b.style.background = side!;
  e.style.background = editor!;
  syntax.forEach((c, i) => {
    const u = el("u");
    u.style.background = c;
    u.style.width = `${[44, 70, 36][i]}%`;
    e.append(u);
  });
  t.append(a, b, e);
  return t;
}

/* ---------- Presets ---------- */
function presets(s: PanelState): HTMLElement {
  const wrap = el("div", { className: "col" });
  const grid = el("div", { className: "cards" });
  grid.setAttribute("role", "radiogroup");
  const start = ui.tab && s.groups.some((g) => g.id === ui.tab) ? ui.tab : (s.groups.find((g) => g.cards.some((c) => c.id === s.look)) ?? s.groups[0]!).id;
  ui.tab = start;
  const renderCards = (x: PanelState) => {
    const g = x.groups.find((y) => y.id === ui.tab) ?? x.groups[0]!;
    grid.setAttribute("aria-label", g.label);
    const selected = x.activeSaved ?? x.look;
    grid.replaceChildren(
      ...g.cards.map((c) => {
        const input = el("input", { type: "radio", name: "look", value: c.id, checked: c.id === selected });
        input.addEventListener("change", () => input.checked && post(c.saved ? { type: "applySaved", id: c.id } : { type: "look", look: c.id }));
        const card = el("label", { className: "card", title: c.hint }, input, thumb(c.thumb), el("strong", { textContent: c.label }), el("small", { textContent: c.hint }));
        if (c.saved) {
          const del = el("button", { className: "small del", textContent: "×", title: x.strings.deleteTheme! });
          del.setAttribute("aria-label", `${x.strings.deleteTheme!}: ${c.label}`);
          del.addEventListener("click", (e) => {
            e.preventDefault();
            post({ type: "deleteSaved", id: c.id });
          });
          card.append(del);
        }
        return card;
      }),
    );
  };
  updaters.push(renderCards);
  const tabs = tabRow(
    s.groups.map((g) => [g.id, g.label] as [string, string]),
    () => ui.tab!,
    (id) => {
      ui.tab = id;
      saveUi();
      for (const u of updaters) u(state!);
    },
  );
  wrap.append(tabs, grid, seedRow(s));
  return wrap;
}

function seedRow(s: PanelState): HTMLElement {
  const picker = el("input", { type: "color", id: "seed" });
  picker.addEventListener("input", () => set({ seed: { ...state!.choices.seed, [state!.variant]: picker.value } }));
  const row = el("div", { className: "field" }, el("label", { htmlFor: "seed", textContent: s.strings.seed! }), picker, el("small", { textContent: s.strings.seedHint! }));
  updaters.push((x) => {
    row.hidden = x.look !== "tonal";
    if (document.activeElement !== picker) picker.value = x.choices.seed[x.variant];
  });
  return row;
}

/* ---------- Make it yours ---------- */
/** Which part of the mini preview each window role paints. */
const PREVIEW_PART: Partial<Record<Role, string>> = { editor: ".e", side: ".b", frame: ".a, .t", panel: ".p", status: ".s", border: ".pv", accent: ".acc", sel: ".selp", cursor: ".c", lineHL: ".cur", fg: ".e" };

function preview(): { node: HTMLElement; light: (role: Role | undefined) => void } {
  const tok = (role: SyntaxRole, text: string) => {
    const t = el("span", { className: "tok", textContent: text });
    t.dataset.role = role;
    return t;
  };
  const caret = el("span", { className: "c" });
  const selp = el("span", { className: "selp" }, tok("str", "'auto'"));
  const code = el(
    "div",
    { className: "code" },
    tok("kw", "class "), tok("type", "Invoice"), tok("pun", " {"), "\n",
    "  ", tok("cmt", "// total with tax"), "\n",
    el("span", { className: "cur" }, "  ", tok("kw", "return "), tok("fn", "round"), tok("pun", "("), tok("var", "$sum"), tok("pun", " * "), tok("num", "1.2"), tok("pun", ")"), caret), "\n",
    "  ", tok("prop", "$this->mode"), tok("pun", " = "), selp, tok("pun", ";"),
  );
  const acc = el("i", { className: "acc" });
  const e = el("div", { className: "e" }, code);
  const node = el("div", { className: "pv" }, el("div", { className: "t" }, acc), el("div", { className: "a" }), el("div", { className: "b" }), e, el("div", { className: "p" }), el("div", { className: "s" }));
  node.setAttribute("aria-hidden", "true");
  updaters.push((x) => {
    const c = x.preview;
    const paint = (sel: string, prop: "background" | "color", v: string) => node.querySelectorAll<HTMLElement>(sel).forEach((n) => (n.style[prop] = v));
    paint(".t", "background", c.frame);
    paint(".a", "background", c.frame);
    paint(".b", "background", c.side);
    paint(".e", "background", c.editor);
    paint(".e", "color", c.fg);
    paint(".p", "background", c.panel);
    paint(".s", "background", c.status);
    paint(".cur", "background", c.lineHL);
    paint(".c", "background", c.cursor);
    paint(".selp", "background", c.sel);
    node.style.borderColor = c.border;
    acc.style.background = c.accent;
    node.querySelectorAll<HTMLElement>(".tok").forEach((t) => {
      const role = t.dataset.role as SyntaxRole;
      const row = x.syntax.find((r) => r.id === role)!;
      t.style.color = row.colour;
      t.style.fontWeight = row.b ? "700" : "400";
      t.style.fontStyle = row.i ? "italic" : "normal";
    });
  });
  const light = (role: Role | undefined) => {
    node.querySelectorAll(".lit").forEach((n) => n.classList.remove("lit"));
    if (!role) return;
    const sel = PREVIEW_PART[role] ?? `.tok[data-role="${role}"]`;
    if (sel === ".pv") node.classList.add("lit");
    else node.querySelectorAll(sel).forEach((n) => n.classList.add("lit"));
  };
  return { node, light };
}

/** Your colours for the variant being edited: a new object, so the patch replaces the whole set. */
function setColour(role: Role, hex: string | undefined): void {
  const s = state!;
  const mine: Colours = { ...s.choices.colours[s.variant] };
  if (hex) mine[role] = hex;
  else delete mine[role];
  set({ colours: { ...s.choices.colours, [s.variant]: mine } });
}

function roleRow(id: Role, label: string, example: string | undefined, current: (x: PanelState) => { colour: string; mine: boolean; b?: boolean; i?: boolean }, light: (r: Role | undefined) => void, withStyle: boolean): HTMLElement {
  const picker = el("input", { type: "color", id: `pick-${id}` });
  const hex = el("input", { type: "text", spellcheck: false, maxLength: 7 });
  const undo = el("button", { className: "small", textContent: "↺" });
  const bi = el("span", { className: "bi" });
  const name = el("span", {}, el("label", { htmlFor: `pick-${id}`, textContent: label }));
  if (example) name.append(el("small", { textContent: example }));
  const row = el("div", { className: "role" }, name, picker, hex, bi);
  picker.addEventListener("input", () => setColour(id, picker.value));
  hex.addEventListener("change", () => {
    const ok = /^#[0-9a-fA-F]{6}$/.test(hex.value);
    hex.setAttribute("aria-invalid", String(!ok));
    if (ok) setColour(id, hex.value.toLowerCase());
  });
  undo.addEventListener("click", () => setColour(id, undefined));
  if (withStyle) {
    const mk = (key: "b" | "i", text: string) => {
      const b = el("button", { className: "small", textContent: text });
      b.addEventListener("click", () => {
        const s = state!, now = current(s);
        const next = { b: !!now.b, i: !!now.i, [key]: !now[key] };
        set({ styles: { ...s.choices.styles, [id]: next } });
      });
      updaters.push((x) => {
        const now = current(x);
        b.setAttribute("aria-pressed", String(!!now[key]));
        b.title = key === "b" ? x.strings.bold! : x.strings.italic!;
        b.setAttribute("aria-label", `${label}: ${b.title}`);
      });
      return b;
    };
    const bold = mk("b", "B");
    bold.style.fontWeight = "700";
    const italic = mk("i", "I");
    italic.style.fontStyle = "italic";
    bi.append(bold, italic);
  }
  bi.append(undo);
  row.addEventListener("mouseenter", () => light(id));
  row.addEventListener("mouseleave", () => light(undefined));
  row.addEventListener("focusin", () => light(id));
  row.addEventListener("focusout", () => light(undefined));
  updaters.push((x) => {
    const now = current(x);
    if (document.activeElement !== picker) picker.value = now.colour.slice(0, 7);
    if (document.activeElement !== hex) {
      hex.value = now.colour.slice(0, 7);
      hex.setAttribute("aria-invalid", "false");
    }
    hex.setAttribute("aria-label", x.strings.hexOf!.replace("{0}", label));
    undo.hidden = !now.mine;
    undo.title = x.strings.usePreset!;
    undo.setAttribute("aria-label", `${x.strings.usePreset!}: ${label}`);
    row.classList.toggle("mine", now.mine);
  });
  return row;
}

function makeItYours(s: PanelState): HTMLElement {
  const str = s.strings;
  const pv = preview();
  ui.edit ??= "syntax";
  const syntax = el("div", { className: "roles" }, ...s.syntax.map((r) => roleRow(r.id, r.label, r.example, (x) => x.syntax.find((y) => y.id === r.id)!, pv.light, true)));
  const windowRows = el("div", { className: "roles" }, ...s.window.map((r) => roleRow(r.id, r.label, undefined, (x) => x.window.find((y) => y.id === r.id)!, pv.light, false)));
  const showPane = () => {
    syntax.hidden = ui.edit !== "syntax";
    windowRows.hidden = ui.edit !== "window";
  };
  updaters.push(showPane);
  const tabs = tabRow<"syntax" | "window">([["syntax", str.syntax!], ["window", str.window!]], () => ui.edit!, (v) => {
    ui.edit = v;
    saveUi();
    for (const u of updaters) u(state!);
  });
  const back = el("button", { className: "small", textContent: str.clearAll! });
  back.addEventListener("click", () => set({ colours: { ...state!.choices.colours, [state!.variant]: {} }, styles: {} }));
  updaters.push((x) => (back.hidden = !x.syntax.some((r) => r.mine) && !x.window.some((r) => r.mine) && Object.keys(x.choices.styles).length === 0));
  const name = el("input", { type: "text", placeholder: str.saveName!, maxLength: 40 });
  name.setAttribute("aria-label", str.saveName!);
  name.style.flex = "1";
  name.style.minWidth = "0";
  const saveBtn = el("button", { className: "primary", textContent: str.saveTheme! });
  saveBtn.addEventListener("click", () => {
    post({ type: "saveTheme", name: name.value });
    name.value = "";
  });
  return el("div", { className: "col" }, el("p", { className: "note", textContent: str.makeHint! }), pv.node, tabs, syntax, windowRows, el("div", { className: "row" }, back), el("div", { className: "row" }, name, saveBtn));
}

/* ---------- Text & fonts ---------- */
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

  col.append(checkbox(str.ligatures!, (x) => x.choices.text.ligatures ?? false, (v) => setText({ ligatures: v })));
  const tabs = el("div", { className: "row" });
  for (const n of [2, 4, 8] as const) {
    const b = el("button", { className: "small", textContent: str.spaces!.replace("{0}", String(n)) });
    b.addEventListener("click", () => setText({ tabSize: n }));
    updaters.push((x) => b.setAttribute("aria-pressed", String(x.choices.text.tabSize === n)));
    tabs.append(b);
  }
  col.append(el("div", { className: "field" }, el("span", { textContent: str.tabSize! }), tabs));
  col.append(checkbox(str.fixedTabs!, (x) => x.choices.text.fixedTabs ?? false, (v) => setText({ fixedTabs: v })));

  const cursors = el("div", { className: "row" });
  for (const [style, label] of [["line", str.line!], ["block", str.block!], ["underline", str.underline!]] as const) {
    const b = el("button", { className: "small", textContent: label });
    b.addEventListener("click", () => setText({ cursorStyle: style }));
    updaters.push((x) => b.setAttribute("aria-pressed", String(x.choices.text.cursorStyle === style)));
    cursors.append(b);
  }
  const width = el("input", { type: "range", min: "1", max: "5", step: "1", id: "tx-cursorWidth" });
  width.addEventListener("input", () => setText({ cursorWidth: Number(width.value) }));
  const widthOut = el("output", {});
  const widthRow = el("div", { className: "slider" }, el("label", { htmlFor: "tx-cursorWidth", textContent: str.cursorWidth! }), width, widthOut);
  updaters.push((x) => {
    widthRow.hidden = x.choices.text.cursorStyle !== "line";
    if (document.activeElement !== width) width.value = String(x.choices.text.cursorWidth ?? 2);
    widthOut.value = `${x.choices.text.cursorWidth ?? 2}px`;
  });
  col.append(el("div", { className: "field" }, el("span", { textContent: str.cursorStyle! }), cursors), widthRow);
  col.append(checkbox(str.terminal!, (x) => x.choices.text.terminal ?? false, (v) => setText({ terminal: v })));

  const mine = el("button", { className: "small", textContent: str.myText! });
  mine.addEventListener("click", () => set({ text: {} }));
  updaters.push((x) => (mine.hidden = Object.keys(x.choices.text).length === 0));
  col.append(el("div", { className: "row" }, mine));
  return col;
}

/* ---------- Layout ---------- */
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

  // Night / Day: switches your theme; the cards and editor then show that mode.
  const mode = el("div", { className: "mode" });
  mode.setAttribute("role", "group");
  for (const v of ["night", "day"] as const) {
    const b = el("button", { textContent: v === "night" ? str.night! : str.day! });
    b.addEventListener("click", () => post({ type: "useTheme", variant: v }));
    updaters.push((x) => b.setAttribute("aria-pressed", String(x.onStackfizz && x.variant === v)));
    mode.append(b);
  }

  const warnings = el("div", { className: "col" });
  warnings.setAttribute("aria-live", "polite");
  updaters.push((x) =>
    warnings.replaceChildren(
      ...x.warnings.map((w) => {
        const fix = el("button", { className: "small", textContent: x.strings.fix! });
        fix.addEventListener("click", () => post({ type: "fix", role: w.role, variant: w.variant }));
        return el("div", { className: "warn" }, el("span", { textContent: w.text }), fix);
      }),
    ),
  );

  const lookName = (x: PanelState) => x.groups.flatMap((g) => g.cards).find((c) => c.id === (x.activeSaved ?? x.look))?.label ?? "";
  const changes = (x: PanelState) => {
    const n = x.syntax.filter((r) => r.mine).length + x.window.filter((r) => r.mine).length + Object.keys(x.choices.styles).length;
    return n ? x.strings.changed!.replace("{0}", String(n)) : x.strings.noChanges!;
  };
  const fontName = (x: PanelState) => x.fonts.find((f) => f.id === x.choices.text.font)?.family ?? x.strings.myFont!;
  const action = (label: string, type: string, primary = false) => {
    const b = el("button", { textContent: label, className: primary ? "primary" : "" });
    b.addEventListener("click", () => post({ type }));
    return b;
  };

  app.append(
    banner,
    mode,
    warnings,
    fold("presets", str.presets!, lookName, presets(s)),
    fold("make", str.make!, changes, makeItYours(s)),
    fold("text", str.textFonts!, fontName, textSection(s)),
    fold(
      "more",
      str.more!,
      undefined,
      el("h4", { className: "sub", textContent: str.currentLine! }),
      radios("line", [["fill", str.fill!], ["border", str.border!], ["both", str.both!], ["off", str.off!]], (x) => x.choices.lineHighlight, (v) => set({ lineHighlight: v })),
      el("div", { className: "col" }, checkbox(str.bracketPairs!, (x) => x.choices.bracketPairs, (v) => set({ bracketPairs: v })), checkbox(str.followOs!, (x) => x.followOs, (on) => post({ type: "followOs", on }))),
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
