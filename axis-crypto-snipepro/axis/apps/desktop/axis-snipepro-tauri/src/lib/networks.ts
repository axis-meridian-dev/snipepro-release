import { invoke } from "@tauri-apps/api/tauri";
import type { NetworkInfo } from "./types";

export async function listNetworks(): Promise<NetworkInfo[]> {
  try {
    return await invoke<NetworkInfo[]>("cmd_list_networks");
  } catch {
    return [];
  }
}

