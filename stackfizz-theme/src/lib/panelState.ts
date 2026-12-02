/** What the extension sends the panel. Shared by src/vscode and src/webview (types only there). */
import type { Choices, GroupId, Hex, LookId, Role, Variant } from "./palette";
import type { FontId, ProfileId } from "./text";

export interface PresetCard {
  /** A preset id, or a saved theme's id (`mine-…`). */
  id: string;
  label: string;
  hint: string;
  /** frame, side, editor, then three syntax colours, in the mode being edited. */
  thumb: Hex[];
  saved?: boolean;
}

export interface PanelState {
  type: "state";
  choices: Choices;
  /** The mode being edited: the theme in use (Night when another theme is active). */
  variant: Variant;
  onStackfizz: boolean;
  followOs: boolean;
  groups: Array<{ id: GroupId; label: string; cards: PresetCard[] }>;
  /** The saved theme that matches the current choices, if any. */
  activeSaved?: string;
  /** Every editable role: label, example, its colour now, and whether you changed it. */
  syntax: Array<{ id: Role; label: string; example: string; colour: Hex; mine: boolean; b: boolean; i: boolean }>;
  window: Array<{ id: Role; label: string; colour: Hex; mine: boolean }>;
  /** Colours for the mini preview. */
  preview: Record<Role, Hex>;
  /** `onDisk`: Stackfizz's font files are in the user font folder (VS Code may need a restart to load them). */
  fonts: Array<{ id: FontId; family: string; also?: string; note: string; installMb?: string; onDisk: boolean }>;
  profiles: Array<{ id: ProfileId; label: string }>;
  warnings: Array<{ role: Role; variant: Variant; text: string }>;
  look: LookId;
  strings: Record<string, string>;
}
