import {
  Button,
  createToaster,
  Toast,
  ToastClose,
  ToastDescription,
  ToastRegion,
  ToastTitle,
} from "@ep133/ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { XIcon } from "lucide-react";
import { DemoStack } from "./_doc-helpers";

const demoToaster = createToaster();

const meta = {
  title: "Components/Toast",
  component: ToastRegion,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Imperative `createToaster()` queue rendered inside `<ToastRegion toaster={...} />` for non-blocking save, sync, and error confirmations.",
      },
    },
  },
} satisfies Meta<typeof ToastRegion>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: { toaster: demoToaster },
  render: () => (
    <>
      <DemoStack>
        <Button
          variant="primary"
          onClick={() =>
            demoToaster.success({
              title: "Pattern P.01 saved",
              description: "16 steps committed to browser bank and WebMIDI queue.",
            })
          }
        >
          Trigger Success Toast
        </Button>
        <Button
          variant="default"
          onClick={() =>
            demoToaster.info({
              title: "Sample normalized",
              description: "Peak ceiling aligned to -0.3 dBFS.",
            })
          }
        >
          Trigger Info Toast
        </Button>
        <Button
          variant="dark"
          onClick={() =>
            demoToaster.error({
              title: "EP-133 offline",
              description: "Connect via USB-C and grant WebMIDI access to sync.",
            })
          }
        >
          Trigger Error Toast
        </Button>
      </DemoStack>

      <ToastRegion toaster={demoToaster} aria-label="Notifications">
        {(item) => (
          <Toast
            key={item.id}
            className="data-[type=error]:border-te-red data-[type=error]:bg-[#fff5f4] data-[type=success]:border-good"
          >
            <div className="min-w-0 flex-1">
              <ToastTitle />
              <ToastDescription />
            </div>
            <ToastClose aria-label="Dismiss notification">
              <XIcon className="size-3.5" aria-hidden="true" />
            </ToastClose>
          </Toast>
        )}
      </ToastRegion>
    </>
  ),
};
