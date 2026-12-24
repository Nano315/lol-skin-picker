import { app } from "electron";

const HIDDEN_FLAG = "--hidden";

/** Lance par Windows a l'ouverture de session : l'app attend pres de l'horloge, sans fenetre. */
export const startedHidden = process.argv.includes(HIDDEN_FLAG);

export function setOpenAtLogin(openAtLogin: boolean): void {
  app.setLoginItemSettings({
    openAtLogin,
    // Guillemets obligatoires : Electron ecrit le chemin tel quel dans le
    // registre, et "LoL Skin Picker.exe" contient des espaces.
    path: `"${app.getPath("exe")}"`,
    args: [HIDDEN_FLAG],
  });
}
