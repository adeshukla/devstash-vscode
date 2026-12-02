/**
 * Fonts Stackfizz can install, pinned to exact files (SECURITY-PLAN T3): HTTPS from one allowlisted host,
 * a fixed commit, expected size and SHA-256. All are SIL Open Font License 1.1; each licence file is
 * installed next to its font. Regenerate only by downloading, checking and re-pinning every file.
 * Sources: google/fonts @ 5026800714d07231937d92eb4cceabf06e05d74e, githubnext/monaspace @ v1.400 (f31794b).
 */
import type { FontId } from "./text";

export interface PinnedFile {
  url: string;
  /** Name we save it under (letters, digits, dashes). */
  file: string;
  size: number;
  sha256: string;
}
export interface CatalogFont {
  family: string;
  files: Array<PinnedFile & { registryName: string }>;
  licence: PinnedFile;
}

export const FONT_HOSTS = ["raw.githubusercontent.com"];

export const CATALOG: Partial<Record<FontId, CatalogFont>> = {
  jetbrains: {
    family: "JetBrains Mono",
    files: [
      { url: "https://raw.githubusercontent.com/google/fonts/5026800714d07231937d92eb4cceabf06e05d74e/ofl/jetbrainsmono/JetBrainsMono%5Bwght%5D.ttf", file: "JetBrainsMono-Variable.ttf", size: 187208, sha256: "48715a42ec242c21e9f02692891e147d022299a52e48d5e413e1a942193ffeda", registryName: "JetBrains Mono (TrueType)" },
      { url: "https://raw.githubusercontent.com/google/fonts/5026800714d07231937d92eb4cceabf06e05d74e/ofl/jetbrainsmono/JetBrainsMono-Italic%5Bwght%5D.ttf", file: "JetBrainsMono-Italic-Variable.ttf", size: 191556, sha256: "85ae2a5cd3f56baf1ce1c21a851322c58e3d8fbe8e8ad4a4d090a820dd7fe558", registryName: "JetBrains Mono Italic (TrueType)" },
    ],
    licence: { url: "https://raw.githubusercontent.com/google/fonts/5026800714d07231937d92eb4cceabf06e05d74e/ofl/jetbrainsmono/OFL.txt", file: "JetBrainsMono-LICENSE.txt", size: 4399, sha256: "b2fe5e8987594e9ffd1d2ca52a2f5d73eb8335243893c5d6254b5ad69269591d" },
  },
  fira: {
    family: "Fira Code",
    files: [
      { url: "https://raw.githubusercontent.com/google/fonts/5026800714d07231937d92eb4cceabf06e05d74e/ofl/firacode/FiraCode%5Bwght%5D.ttf", file: "FiraCode-Variable.ttf", size: 260364, sha256: "9335b082b3c7850d98a64b584f3417f65355f3471278bb5eeb8c6c0e8657aeeb", registryName: "Fira Code (TrueType)" },
    ],
    licence: { url: "https://raw.githubusercontent.com/google/fonts/5026800714d07231937d92eb4cceabf06e05d74e/ofl/firacode/OFL.txt", file: "FiraCode-LICENSE.txt", size: 4391, sha256: "926041dac670e6922505e35ac1661a4e8d20f1ffeabbbcb5edb5544370702369" },
  },
  cascadia: {
    family: "Cascadia Code",
    files: [
      { url: "https://raw.githubusercontent.com/google/fonts/5026800714d07231937d92eb4cceabf06e05d74e/ofl/cascadiacode/CascadiaCode%5Bwght%5D.ttf", file: "CascadiaCode-Variable.ttf", size: 727940, sha256: "30f2e14a5c389b346b1fce110c4ddcf0dc5ce8265faf5eca2ab7323f49dba590", registryName: "Cascadia Code (TrueType)" },
      { url: "https://raw.githubusercontent.com/google/fonts/5026800714d07231937d92eb4cceabf06e05d74e/ofl/cascadiacode/CascadiaCode-Italic%5Bwght%5D.ttf", file: "CascadiaCode-Italic-Variable.ttf", size: 530444, sha256: "33559b4beb60523b824e25a416b5de2779a9bc7c7ce32ce128490b42acbf4681", registryName: "Cascadia Code Italic (TrueType)" },
    ],
    licence: { url: "https://raw.githubusercontent.com/google/fonts/5026800714d07231937d92eb4cceabf06e05d74e/ofl/cascadiacode/OFL.txt", file: "CascadiaCode-LICENSE.txt", size: 4395, sha256: "82c05d6c53dfa0c9025985c19e371810020b74ed2c61d51d370f2a8ab2506d52" },
  },
  geist: {
    family: "Geist Mono",
    files: [
      { url: "https://raw.githubusercontent.com/google/fonts/5026800714d07231937d92eb4cceabf06e05d74e/ofl/geistmono/GeistMono%5Bwght%5D.ttf", file: "GeistMono-Variable.ttf", size: 171948, sha256: "d00e590b8eb3a59acc329b2d044fd143ae935090b7da33199ebee27cc7de8196", registryName: "Geist Mono (TrueType)" },
      { url: "https://raw.githubusercontent.com/google/fonts/5026800714d07231937d92eb4cceabf06e05d74e/ofl/geistmono/GeistMono-Italic%5Bwght%5D.ttf", file: "GeistMono-Italic-Variable.ttf", size: 182656, sha256: "70c15be47d55f637197f7e38570dbca16b35777ea647dc3598f61bf3961d2b0d", registryName: "Geist Mono Italic (TrueType)" },
    ],
    licence: { url: "https://raw.githubusercontent.com/google/fonts/5026800714d07231937d92eb4cceabf06e05d74e/ofl/geistmono/OFL.txt", file: "GeistMono-LICENSE.txt", size: 4387, sha256: "1781d2806a07d91c4edf4740b88449fab7d0eadad53f7c351b94cd4d4eb8c00f" },
  },
  plex: {
    family: "IBM Plex Mono",
    files: [
      { url: "https://raw.githubusercontent.com/google/fonts/5026800714d07231937d92eb4cceabf06e05d74e/ofl/ibmplexmono/IBMPlexMono-Regular.ttf", file: "IBMPlexMono-Regular.ttf", size: 135580, sha256: "6a3412f058c7d8dfd9170c41e85ade48e5156ecb89356110ca57a0a27734af46", registryName: "IBM Plex Mono (TrueType)" },
      { url: "https://raw.githubusercontent.com/google/fonts/5026800714d07231937d92eb4cceabf06e05d74e/ofl/ibmplexmono/IBMPlexMono-Italic.ttf", file: "IBMPlexMono-Italic.ttf", size: 143920, sha256: "3362fc791b0652193328b862c1c5f23a789bc7288b1617fa63302f88689a2a34", registryName: "IBM Plex Mono Italic (TrueType)" },
      { url: "https://raw.githubusercontent.com/google/fonts/5026800714d07231937d92eb4cceabf06e05d74e/ofl/ibmplexmono/IBMPlexMono-Bold.ttf", file: "IBMPlexMono-Bold.ttf", size: 137784, sha256: "ac27abd6450a64dd94467580a02fe6235156d5b92f2926ebbc8e7489df64e0be", registryName: "IBM Plex Mono Bold (TrueType)" },
      { url: "https://raw.githubusercontent.com/google/fonts/5026800714d07231937d92eb4cceabf06e05d74e/ofl/ibmplexmono/IBMPlexMono-BoldItalic.ttf", file: "IBMPlexMono-BoldItalic.ttf", size: 144512, sha256: "af4e05a761e98c1adf064c48a6352c9bec1a6ad70982cd2a544149323391f98e", registryName: "IBM Plex Mono Bold Italic (TrueType)" },
    ],
    licence: { url: "https://raw.githubusercontent.com/google/fonts/5026800714d07231937d92eb4cceabf06e05d74e/ofl/ibmplexmono/OFL.txt", file: "IBMPlexMono-LICENSE.txt", size: 4456, sha256: "7e6b2818edbd8f6a01ae80641cc8f16a51080d08fb4e532be3a0b6f74adb07da" },
  },
  monaspace: {
    family: "Monaspace Neon",
    files: [
      { url: "https://raw.githubusercontent.com/githubnext/monaspace/f31794b6e9e65698a062262e2f826f679dcb7070/fonts/Variable%20Fonts/Monaspace%20Neon/Monaspace%20Neon%20Var.ttf", file: "MonaspaceNeon-Variable.ttf", size: 1646548, sha256: "e3cc8bf1c4a0384309d584c0dce9291166535066c538e60e2d5ac444b76fec4c", registryName: "Monaspace Neon Var (TrueType)" },
    ],
    licence: { url: "https://raw.githubusercontent.com/githubnext/monaspace/f31794b6e9e65698a062262e2f826f679dcb7070/LICENSE", file: "MonaspaceNeon-LICENSE.txt", size: 4479, sha256: "0e84e5f7dd6f05e74a00f2fb828ca43e489d954f5509ff0fa439ea18c0d35fe9" },
  },
};
