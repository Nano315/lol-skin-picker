import { app } from "electron";
import { broadcast } from "./windows/broadcast";

/** La beta a le sien : les deux apps peuvent etre installees sur le meme PC. */
const SCHEME =
  import.meta.env.MODE === "staging" ? "skinpicker-beta" : "skinpicker";

/** Le lien vient de n'importe quel site : tout ce qui n'est pas un code de room est ignore. */
const JOIN_LINK = /^skinpicker(?:-beta)?:\/\/join\/([A-HJ-NP-Z2-9]{8})\/?$/i;

/** Room demandee par un lien, tant que la fenetre ne l'a pas lue. */
let joinCode: string | null = null;

export function findJoinCode(argv: string[]): string | null {
  for (const arg of argv) {
    const code = JOIN_LINK.exec(arg)?.[1];
    if (code) return code.toUpperCase();
  }
  return null;
}

/** Au lancement : l'app ouvre ces liens, et l'un d'eux l'a peut-etre ouverte. */
export function initJoinLinks(): void {
  // En dev, c'est `electron.exe` qui serait enregistre.
  // shortcut: desinstaller l'app laisse l'inscription dans Windows, a retirer
  // dans l'installeur NSIS si des liens morts genent quelqu'un.
  if (app.isPackaged) app.setAsDefaultProtocolClient(SCHEME);
  joinCode = findJoinCode(process.argv);
}

/** Lien clique alors que l'app tourne deja : Windows la relance avec. */
export function receiveJoinLink(argv: string[]): void {
  const code = findJoinCode(argv);
  if (!code) return;
  joinCode = code;
  broadcast("open-premade");
}

/** Une seule lecture : recharger la fenetre ne rejoint pas la room une deuxieme fois. */
export function takeJoinCode(): string | null {
  const code = joinCode;
  joinCode = null;
  return code;
}
