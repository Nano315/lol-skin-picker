import { ipcMain, type BrowserWindow } from "electron";
import type { GameflowService } from "../../services/gameflow.service";
import { takeJoinCode } from "../joinLink";
import { showInviteNotice } from "../windows/tray";

export function registerInvitesIpc(
  gameflow: GameflowService,
  getWin: () => BrowserWindow | null
) {
  ipcMain.handle("invites:take-join-code", () => takeJoinCode());

  // Fenetre sous les yeux du joueur, la carte suffit. En partie, rien ne
  // s'affiche par-dessus le jeu.
  ipcMain.handle("invites:notify", (_e, fromName: string) => {
    if (getWin()?.isFocused() || gameflow.phase === "InProgress") return;
    showInviteNotice(fromName);
  });
}
