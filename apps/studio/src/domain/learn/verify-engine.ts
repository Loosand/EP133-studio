import type { GroupId } from "@ep133/core/device";
import { noteToPad } from "@ep133/core/device";
import type { HardwareControlId, VerificationRule } from "@/domain/learn/types";
import { useDeviceStore } from "@/stores/device-store";
import { usePadsStore } from "@/stores/pads-store";
import { type DeviceNoteEvent, realtimeBus } from "@/stores/realtime-bus";

export interface VerificationSnapshot {
  project: number | null;
  group: GroupId;
  selectedPad: string;
  padSounds: Record<string, number | null>;
  transportPlaying: boolean;
  transportBpm: number | null;
}

export interface VerificationState {
  passed: boolean;
  hitCount: number;
  velocitySpread: number;
  activatedControls: HardwareControlId[];
}

export interface VerificationEvaluator {
  onSnapshot: (next: VerificationSnapshot) => VerificationState;
  onDeviceNote: (event: DeviceNoteEvent) => VerificationState;
  onVirtualControl: (controlId: HardwareControlId) => VerificationState;
  markManualComplete: () => VerificationState;
  getState: () => VerificationState;
}

function readPadsSoundsMap(pads: Record<string, { sound: number | null }>): Record<string, number | null> {
  const out: Record<string, number | null> = {};
  for (const [key, value] of Object.entries(pads)) {
    out[key] = value.sound;
  }
  return out;
}

export function captureStudioVerificationSnapshot(): VerificationSnapshot {
  const padsState = usePadsStore.getState();
  const deviceState = useDeviceStore.getState();
  return {
    project: padsState.project,
    group: padsState.group,
    selectedPad: padsState.selectedPad,
    padSounds: readPadsSoundsMap(padsState.pads),
    transportPlaying: Boolean(deviceState.deviceTransport?.playing),
    transportBpm: deviceState.deviceTransport?.bpm ?? null,
  };
}

export function createVerificationEvaluator(
  rule: VerificationRule,
  initialSnapshot: VerificationSnapshot,
): VerificationEvaluator {
  const initialSound =
    rule.kind === "device_pad_sound_changed" ? (initialSnapshot.padSounds[rule.pad] ?? null) : null;

  let passed = false;
  let hitCount = 0;
  let minVel = Number.POSITIVE_INFINITY;
  let maxVel = Number.NEGATIVE_INFINITY;
  const activatedSet = new Set<HardwareControlId>();

  const buildState = (): VerificationState => ({
    passed,
    hitCount,
    velocitySpread: maxVel >= minVel ? maxVel - minVel : 0,
    activatedControls: Array.from(activatedSet),
  });

  const evaluateSnapshot = (snapshot: VerificationSnapshot): boolean => {
    switch (rule.kind) {
      case "device_project":
        return snapshot.project !== null && snapshot.project >= rule.min && snapshot.project <= rule.max;
      case "device_group":
        return snapshot.group === rule.group;
      case "device_pad_selection":
        return snapshot.selectedPad === rule.pad;
      case "device_pad_sound_changed": {
        const currentSound = snapshot.padSounds[rule.pad] ?? null;
        return currentSound !== null && currentSound !== initialSound;
      }
      case "device_transport_bpm": {
        if (rule.requirePlaying && !snapshot.transportPlaying) return false;
        return (
          snapshot.transportBpm !== null &&
          snapshot.transportBpm >= rule.min &&
          snapshot.transportBpm <= rule.max
        );
      }
      default:
        return passed;
    }
  };

  if (evaluateSnapshot(initialSnapshot)) {
    passed = true;
  }

  return {
    onSnapshot: (next) => {
      if (!passed && evaluateSnapshot(next)) {
        passed = true;
      }
      return buildState();
    },

    onDeviceNote: (event) => {
      if (passed || rule.kind !== "device_pad_hit" || !event.on) {
        return buildState();
      }
      const mappedPad = noteToPad(event.note);
      if (rule.pad && mappedPad?.label !== rule.pad) {
        return buildState();
      }
      hitCount += 1;
      minVel = Math.min(minVel, event.velocity);
      maxVel = Math.max(maxVel, event.velocity);
      const spread = maxVel >= minVel ? maxVel - minVel : 0;
      const spreadOk = rule.minVelocitySpread === undefined || spread >= rule.minVelocitySpread;
      if (hitCount >= rule.count && spreadOk) {
        passed = true;
      }
      return buildState();
    },

    onVirtualControl: (controlId) => {
      activatedSet.add(controlId);
      if (!passed && rule.kind === "virtual_control_action") {
        passed = rule.controls.every((required) => activatedSet.has(required));
      }
      return buildState();
    },

    markManualComplete: () => {
      passed = true;
      return buildState();
    },

    getState: buildState,
  };
}

export function subscribeStudioVerification(
  rule: VerificationRule,
  onChange: (state: VerificationState) => void,
): {
  onVirtualControl: (controlId: HardwareControlId) => void;
  markManualComplete: () => void;
  dispose: () => void;
} {
  const evaluator = createVerificationEvaluator(rule, captureStudioVerificationSnapshot());
  onChange(evaluator.getState());

  const handleStoreChange = () => {
    onChange(evaluator.onSnapshot(captureStudioVerificationSnapshot()));
  };

  const unsubPads = usePadsStore.subscribe(handleStoreChange);
  const unsubDevice = useDeviceStore.subscribe(handleStoreChange);
  const unsubNotes = realtimeBus.onDeviceNote((ev) => {
    onChange(evaluator.onDeviceNote(ev));
  });

  return {
    onVirtualControl: (controlId) => onChange(evaluator.onVirtualControl(controlId)),
    markManualComplete: () => onChange(evaluator.markManualComplete()),
    dispose: () => {
      unsubPads();
      unsubDevice();
      unsubNotes();
    },
  };
}
