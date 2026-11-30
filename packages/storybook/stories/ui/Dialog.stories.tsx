import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
  Input,
} from "@ep133/ui";
import type { Meta, StoryObj } from "@storybook/react-vite";

const meta = {
  title: "Components/Dialog",
  component: Dialog,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Accessible modal `Dialog` and destructive `AlertDialog` with backdrop blur, focus trap, and Escape dismissal.",
      },
    },
  },
} satisfies Meta<typeof Dialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <Dialog>
      <DialogTrigger className="inline-flex h-8 cursor-pointer items-center rounded-[5px] border border-te-ink/18 bg-white px-3 font-mono text-xs font-semibold text-te-ink hover:bg-paper">
        Commit Pattern
      </DialogTrigger>
      <DialogBackdrop />
      <DialogContent>
        <DialogTitle>Commit Pattern to Hardware</DialogTitle>
        <DialogDescription>
          Write current step buffer and pad assignments into device memory slot P.04.
        </DialogDescription>
        <div className="mt-3 flex flex-col gap-1">
          <span className="font-mono text-[10px] font-bold uppercase text-te-muted">Snapshot Note</span>
          <Input defaultValue="Dub Kit v2 · Live Fill" />
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <DialogClose>Cancel</DialogClose>
          <DialogClose className="border-te-orange/60 bg-te-orange font-bold text-te-ink">
            Write Slot
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  ),
};

export const AlertDialogConfirm: Story = {
  render: () => (
    <AlertDialog>
      <AlertDialogTrigger className="inline-flex h-8 cursor-pointer items-center rounded-[5px] border border-te-red/40 bg-te-red/10 px-3 font-mono text-xs font-semibold text-te-red hover:bg-te-red/15">
        Erase Bank A
      </AlertDialogTrigger>
      <AlertDialogBackdrop />
      <AlertDialogContent>
        <AlertDialogTitle>Erase All Steps in Bank A?</AlertDialogTitle>
        <AlertDialogDescription>
          This clears all 16 steps across 12 pads for the selected bar range. Audio samples on disk are kept.
        </AlertDialogDescription>
        <div className="mt-4 flex justify-end gap-2">
          <AlertDialogClose>Keep Pattern</AlertDialogClose>
          <AlertDialogClose className="border-te-red bg-te-red text-paper hover:brightness-95">
            Erase Bank
          </AlertDialogClose>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  ),
};
