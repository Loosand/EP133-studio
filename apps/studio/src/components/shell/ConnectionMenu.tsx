import {
  Menu,
  MenuContent,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from "@ep133/ui/menu";
import { CableIcon, CheckIcon, ChevronDownIcon, RefreshCwIcon, UnplugIcon } from "lucide-react";
import { HoverTip } from "@/components/ui/hover-tip";
import { useI18n } from "@/stores/i18n-store";
import { useStudioStore } from "@/stores/studio-store";

const EMPTY_PORTS: string[] = [];

export interface ConnectionMenuProps {
  compact?: boolean;
}

export function ConnectionMenu({ compact = false }: ConnectionMenuProps) {
  const { messages } = useI18n();
  const online = useStudioStore((s) => s.online);
  const connection = useStudioStore((s) => s.server?.connection);
  const ports = useStudioStore((s) => s.server?.ports) ?? EMPTY_PORTS;
  const connectPort = useStudioStore((s) => s.connectPort);
  const disconnectPort = useStudioStore((s) => s.disconnectPort);
  const refreshState = useStudioStore((s) => s.refreshState);
  const toggleBrowserSound = useStudioStore((s) => s.toggleBrowserSound);

  const connected = Boolean(connection?.connected);
  const label = !online
    ? messages.connection.serverOffline
    : connected
      ? connection?.port || messages.connection.connectedFallback
      : messages.connection.noDevice;

  const dotClass = !online ? "bg-te-red" : connected ? "bg-good" : "bg-warn";

  return (
    <Menu>
      <HoverTip id="connection" align="start">
        <MenuTrigger
          aria-label={`Hardware connection: ${label}`}
          className={compact ? "w-full justify-center px-1.5" : "w-full justify-between"}
        >
          <span className="flex min-w-0 items-center gap-1.5">
            <span
              className={`inline-block size-2 shrink-0 rounded-full border border-te-ink ${dotClass}`}
              aria-hidden="true"
            />
            {compact ? null : <span className="truncate font-mono text-[11px]">{label}</span>}
          </span>
          {compact ? null : (
            <ChevronDownIcon className="size-3.5 shrink-0 text-te-muted" aria-hidden="true" />
          )}
        </MenuTrigger>
      </HoverTip>

      <MenuContent align="start">
        <MenuGroup>
          <MenuGroupLabel>{messages.connection.portsGroup}</MenuGroupLabel>
          {ports.length === 0 ? (
            <MenuItem disabled>{messages.connection.noPorts}</MenuItem>
          ) : (
            ports.map((port) => {
              const isCurrent = connected && connection?.port === port;
              return (
                <MenuItem
                  key={port}
                  onSelect={() => {
                    void connectPort(port);
                  }}
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <CableIcon className="size-3.5 shrink-0 text-te-muted" aria-hidden="true" />
                    <span className="truncate">{port}</span>
                  </span>
                  {isCurrent ? (
                    <CheckIcon className="size-3.5 shrink-0 text-te-orange" aria-hidden="true" />
                  ) : null}
                </MenuItem>
              );
            })
          )}
        </MenuGroup>

        <MenuSeparator />
        <MenuItem
          onSelect={() => {
            void connectPort(null);
          }}
        >
          <span>{messages.connection.autoConnect}</span>
        </MenuItem>
        <MenuItem
          onSelect={() => {
            toggleBrowserSound(true);
            void connectPort("simulator");
          }}
        >
          <span>{messages.connection.simulator}</span>
        </MenuItem>
        {connected ? (
          <MenuItem
            onSelect={() => {
              void disconnectPort();
            }}
          >
            <span className="flex items-center gap-1.5 text-te-red">
              <UnplugIcon className="size-3.5" aria-hidden="true" />
              {messages.connection.disconnect}
            </span>
          </MenuItem>
        ) : null}
        <MenuItem
          onSelect={() => {
            void refreshState();
          }}
        >
          <span className="flex items-center gap-1.5">
            <RefreshCwIcon className="size-3.5" aria-hidden="true" />
            {messages.connection.refreshState}
          </span>
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}
