/** What the extension sends the Customize panel. Shared by src/vscode and src/webview (types only there). */
import type { AccentId, Choices, Effect, GroupId, Hex, LookId, Role, Variant } from "./palette";
import type { FontId, ProfileId } from "./text";

export interface PanelState {
  type: "state";
  choices: Choices;
  /** The theme being edited: the one in use, or Night when another theme is active. */
  variant: Variant;
  onStackfizz: boolean;
  followOs: boolean;
  groups: Array<{ id: GroupId; label: string; looks: Array<{ id: LookId; label: string; hint: string; strip: Hex[] }> }>;
  /** Swatch colour of every accent preset for the variant being edited. */
  accents: Array<{ id: AccentId; label: string; colour: Hex }>;
  /** What each pickable colour currently is, for the variant being edited. */
  roles: Array<{ id: Role; label: string; colour: Hex; mine: boolean }>;
  effects: Array<{ id: Effect; label: string; hint: string }>;
  /** Fonts on offer; the panel checks which are installed. `note` says e.g. "comes with Windows". */
  /** `onDisk`: Stackfizz's font files are in the user font folder (VS Code may need a restart to load them). */
  fonts: Array<{ id: FontId; family: string; also?: string; note: string; installMb?: string; onDisk: boolean }>;
  profiles: Array<{ id: ProfileId; label: string }>;
  warnings: Array<{ role: Role; variant: Variant; text: string }>;
  strings: Record<string, string>;
}
