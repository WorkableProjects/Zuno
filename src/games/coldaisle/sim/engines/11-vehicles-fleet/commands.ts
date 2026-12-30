import type { CommandResult } from "../../schema";
import type { VehiclesFleetState } from "./schema";

export type VehiclesFleetCommand = {
  type: "fleet/addVehicle";
  vehicleId: string;
};

export function handleCommand(
  state: VehiclesFleetState,
  cmd: VehiclesFleetCommand,
): CommandResult<void> {
  if (!state.ownedVehicleIds.includes(cmd.vehicleId)) {
    state.ownedVehicleIds.push(cmd.vehicleId);
  }
  state.activeVehicleId = cmd.vehicleId;
  return { ok: true, reactions: [{ tier: "macro", type: "fleet/vehicleAdded", targetId: cmd.vehicleId }] };
}
