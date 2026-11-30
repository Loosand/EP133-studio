import { addons } from "storybook/manager-api";
import { create } from "storybook/theming";

const ep133Theme = create({
  base: "light",
  brandTitle: "EP-133 UI",
  colorPrimary: "#f05a24",
  colorSecondary: "#231f20",
  appBg: "#ecebe5",
  appContentBg: "#f8f7f3",
  appPreviewBg: "#f8f7f3",
  appBorderColor: "rgba(35, 31, 32, 0.12)",
  appBorderRadius: 6,
  fontBase: '"Helvetica Neue", Helvetica, "PingFang SC", "Noto Sans SC", Arial, sans-serif',
  fontCode: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace',
  textColor: "#231f20",
  textInverseColor: "#f8f7f3",
  textMutedColor: "#75737b",
  barTextColor: "#4a4950",
  barHoverColor: "#231f20",
  barSelectedColor: "#f05a24",
  barBg: "#f8f7f3",
  inputBg: "#ffffff",
  inputBorder: "rgba(35, 31, 32, 0.18)",
  inputTextColor: "#231f20",
  inputBorderRadius: 5,
});

addons.setConfig({
  theme: ep133Theme,
  layout: { showPanel: true },
});
