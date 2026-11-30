import { MotionConfig } from "@ep133/ui";
import type { Preview } from "@storybook/react-vite";
import "../../../apps/studio/src/styles/index.css";
import "./preview.css";

const preview: Preview = {
  decorators: [
    (Story) => (
      <MotionConfig reducedMotion="user">
        <Story />
      </MotionConfig>
    ),
  ],
  parameters: {
    layout: "centered",
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
      expanded: true,
    },
    docs: {
      toc: true,
    },
    options: {
      storySort: {
        order: [
          "Overview",
          ["Introduction", "Design Tokens", "Control Norms", "Brand"],
          "EP-133",
          "Instrument",
          "Components",
          "Studio",
        ],
      },
    },
  },
};

export default preview;
