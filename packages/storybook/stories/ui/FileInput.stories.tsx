import {
  FileInput,
  FileInputDropzone,
  FileInputItem,
  FileInputItemRemove,
  FileInputList,
  FileInputTrigger,
  formatFileSize,
} from "@ep133/ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { UploadIcon, XIcon } from "lucide-react";
import { useState } from "react";

const SAMPLE_DEMO_FILES = [
  new File(["kick"], "kick_808_sub.wav", { type: "audio/wav" }),
  new File(["snare-data-preview"], "snare_tape_04.wav", { type: "audio/wav" }),
];

const meta = {
  title: "Components/File Input",
  component: FileInput,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Drag-and-drop and click-to-browse file uploader (`@ui-sdk/react/file-input`) for importing `.wav` / `.aiff` audio samples.",
      },
    },
  },
} satisfies Meta<typeof FileInput>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => {
    const [files, setFiles] = useState<File[]>(SAMPLE_DEMO_FILES);
    return (
      <FileInput
        value={files}
        onValueChange={setFiles}
        accept="audio/*,.wav,.aif,.aiff"
        multiple
        className="w-[360px] max-w-full"
      >
        <FileInputDropzone className="flex flex-col items-center gap-2 py-5">
          <span className="font-mono text-xs font-semibold text-te-ink">Drop WAV / AIFF files here</span>
          <span className="text-[11px] text-te-muted">Converted automatically to 46.9 kHz 16-bit PCM</span>
          <FileInputTrigger className="mt-1">
            <UploadIcon className="size-3.5" aria-hidden="true" />
            Choose Audio Files
          </FileInputTrigger>
        </FileInputDropzone>
        <FileInputList>
          <FileInputItem>
            {({ file }) => (
              <>
                <span className="truncate font-mono text-[11px] font-medium text-te-ink">{file.name}</span>
                <div className="flex items-center gap-2">
                  <span className="font-num text-[10px] text-te-muted">{formatFileSize(file.size)}</span>
                  <FileInputItemRemove aria-label={`Remove ${file.name}`}>
                    <XIcon className="size-3" aria-hidden="true" />
                  </FileInputItemRemove>
                </div>
              </>
            )}
          </FileInputItem>
        </FileInputList>
      </FileInput>
    );
  },
};
