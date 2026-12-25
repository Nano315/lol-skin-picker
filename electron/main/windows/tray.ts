import { Menu, Tray, nativeImage, app, dialog } from "electron";
import path from "node:path";
import fs from "node:fs";
import { createRequire } from "node:module";
import type {
  ProgressInfo,
  UpdateDownloadedEvent,
  UpdateInfo,
} from "electron-updater";
import { logger } from "../../logger";
import { track } from "../telemetry";
import { fetchWithTimeout } from "../../utils/fetchWithTimeout";

const require = createRequire(import.meta.url);

let tray: Tray | null = null;

/** La derniere bulle annonce une invitation : cliquer dessus ouvre la page Premade. */
let inviteNotice = false;

// Etat partage entre les evenements electron-updater et les actions utilisateur.
//   manualCheckInFlight  : un click tray "Check for Updates" est en cours (on
//                          pilote tout a la main, on court-circuite le flux auto)
//   downloadInProgress   : evite les doubles downloads si l'utilisateur reclique
let manualCheckInFlight = false;
let downloadInProgress = false;

type AutoUpdater = typeof import("electron-updater")["autoUpdater"];
let autoUpdater: AutoUpdater | null = null;
let updaterChannel: "latest" | "beta" = "latest";
let listenersRegistered = false;

// Etat partage avec le renderer (pastille in-app dans la title bar). On garde
// une source de verite unique pour que le renderer puisse interroger l'etat
// courant a tout moment (au mount du composant, apres reload, etc.) en plus
// de s'abonner aux broadcasts.
export type UpdateStatus =
  | "idle"
  | "available"
  | "downloading"
  | "downloaded"
  | "not-available"
  | "error"
  | "unavailable";

export interface UpdateState {
  status: UpdateStatus;
  currentVersion: string;
  newVersion: string | null;
  channel: "latest" | "beta" | null;
  percent: number | null;
  errorMessage: string | null;
}

let currentUpdateState: UpdateState = {
  status: "idle",
  currentVersion: app.getVersion(),
  newVersion: null,
  channel: null,
  percent: null,
  errorMessage: null,
};

// Reference vers la mainWindow pour broadcaster sans avoir a la passer a
// chaque appel. Initialise dans updaterHooks() (au boot, avant que la
// fenetre soit ready : on tolere les broadcasts a vide tant qu'elle n'existe pas).
let broadcastWin: (() => Electron.BrowserWindow | null) | null = null;

function setUpdateState(partial: Partial<UpdateState>): void {
  currentUpdateState = { ...currentUpdateState, ...partial };
  const win = broadcastWin?.();
  if (win && !win.isDestroyed()) {
    win.webContents.send("updates:status", currentUpdateState);
  }
}

export function getUpdateState(): UpdateState {
  return currentUpdateState;
}

/**
 * Lit le canal de mise a jour depuis le package.json embarque.
 * electron-builder injecte extraMetadata.updateChannel au moment du build
 * ("latest" pour la config release, "beta" pour la config beta).
 *
 * On utilise app.getAppPath() plutot qu'un require("../../package.json")
 * fragile : le chemin relatif est casse dans l'asar selon la facon dont le
 * bundler reecrit les chemins. getAppPath() renvoie toujours la racine
 * logique de l'app (app.asar en prod).
 */
function readUpdateChannel(): "latest" | "beta" {
  try {
    const pkgPath = path.join(app.getAppPath(), "package.json");
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf-8"));
    return pkg.updateChannel === "beta" ? "beta" : "latest";
  } catch (err) {
    logger.warn(
      `[Updater] Could not read updateChannel, defaulting to "latest": ${
        err instanceof Error ? err.message : String(err)
      }`,
    );
    return "latest";
  }
}

/**
 * Charge electron-updater (prod uniquement) et configure l'instance partagee.
 * Tout le code qui a besoin de l'updater passe par ici : garantit que la
 * configuration (canal, autoDownload, etc.) est appliquee une seule fois.
 */
function getAutoUpdater(): AutoUpdater | null {
  if (!app.isPackaged) {
    // Pas d'auto-update en dev : electron-updater veut un installeur signe
    // et une URL de publish accessible.
    return null;
  }

  if (autoUpdater) return autoUpdater;

  try {
    ({ autoUpdater } =
      require("electron-updater") as typeof import("electron-updater"));

    updaterChannel = readUpdateChannel();

    // Verrouille le canal : la version beta ne verra JAMAIS les releases
    // stables (et inversement) car electron-updater ne lit que <channel>.yml.
    autoUpdater!.channel = updaterChannel;

    // On prend la main sur le download ET sur l'installation. Sans ca, un
    // check (auto ou manuel) peut telecharger + preparer l'install sans que
    // l'utilisateur voie quoi que ce soit -> c'est ce qui donnait l'impression
    // que "ca installe tout seul".
    autoUpdater!.autoDownload = false;
    autoUpdater!.autoInstallOnAppQuit = false;

    // Garde-fous :
    //   - pas de downgrade,
    //   - prereleases autorisees UNIQUEMENT sur le canal beta (les versions beta
    //     embarquent un suffixe -beta.N, ce sont techniquement des prereleases).
    //     Sur le canal stable, allowPrerelease=false empeche tout debordement
    //     accidentel vers une beta (ceinture + bretelles avec channel=beta/latest).
    autoUpdater!.allowDowngrade = false;
    autoUpdater!.allowPrerelease = updaterChannel === "beta";

    autoUpdater!.logger = logger as unknown as Console;

    logger.info(
      `[Updater] Initialised on channel "${updaterChannel}" (current v${app.getVersion()})`,
    );
    return autoUpdater;
  } catch (err) {
    console.error("[Updater] electron-updater not available:", err);
    return null;
  }
}

function getTrayIconPath() {
  if (app.isPackaged) {
    const p = path.join(process.resourcesPath, "icon.ico");
    if (fs.existsSync(p)) return p;
    console.warn("[Tray] Not found:", p);
    return "";
  } else {
    const p = path.join(process.cwd(), "public", "icon.ico");
    if (fs.existsSync(p)) return p;
    console.warn("[Tray] Not found (dev):", p);
    return "";
  }
}

/**
 * Affiche une message box.
 * Ne parente PAS sur la fenetre quand elle est masquee : sinon la popup
 * peut ne jamais s'afficher (ou rester derriere le tray), ce qui expliquait
 * les "aucun affichage" quand on cliquait sur Check for Updates depuis le tray.
 */
function showDialog(
  getWin: () => Electron.BrowserWindow | null,
  opts: Electron.MessageBoxOptions,
) {
  const parent = getWin();
  if (parent && !parent.isDestroyed() && parent.isVisible()) {
    return dialog.showMessageBox(parent, opts);
  }
  return dialog.showMessageBox(opts);
}

function channelLabel() {
  return updaterChannel === "beta" ? "Beta" : "Stable";
}

/**
 * Verifie qu'une version appartient bien au canal courant.
 *
 * Pourquoi : electron-updater v6 a un comportement surprenant avec
 * allowPrerelease=true + channel="beta". Quand une release STABLE plus recente
 * qu'une beta existe (ex: on sort 7.3.2 stable apres 7.3.2-beta.2), le
 * GitHubProvider (voir node_modules/electron-updater/out/providers/GitHubProvider.js,
 * methode getLatestVersion) selectionne quand meme la stable comme candidate,
 * echoue a trouver beta.yml, puis FALLBACK sur latest.yml — et propose donc la
 * stable a un utilisateur beta.
 *
 * On filtre ici : un user beta n'accepte QUE des versions avec "-beta", un
 * user stable n'accepte QUE des versions sans suffixe prerelease.
 *
 * Ce filtre est un garde-fou (ceinture) en complement de pinBetaFeedUrl
 * (bretelles) : meme si le feed beta est bien pointe sur la bonne release,
 * si jamais l'updater renvoie autre chose on bloque.
 */
function isVersionForChannel(
  version: string,
  channel: "latest" | "beta",
): boolean {
  const isBetaVersion = version.includes("-beta");
  return channel === "beta" ? isBetaVersion : !isBetaVersion;
}

// Owner/repo sont voulus hard-codes : on veut echouer vite si quelqu'un
// forke le projet sans reconfigurer ce pointeur. Le GitHub provider gere ca
// via publish config, mais on utilise le generic provider ici, donc on doit
// connaitre ces infos explicitement.
const GITHUB_OWNER = "Nano315";
const GITHUB_REPO = "lol-skin-picker";

/**
 * Pour le canal beta UNIQUEMENT : interroge l'API GitHub pour trouver la
 * derniere prerelease "-beta", puis bascule autoUpdater en mode generic
 * provider pointant specifiquement sur cette release.
 *
 * Raison : le GitHubProvider d'electron-updater v6.6.2 a un bug d'iteration
 * (voir GitHubProvider.js:51-82). Avec allowPrerelease=true + channel="beta" :
 *   1. il prend la PREMIERE entree du feed atom (triee par date de publication)
 *   2. si c'est une stable plus recente qu'une beta (ex: 8.0.0 publiee 9s apres
 *      8.0.0-beta.0), elle est selectionnee : "shouldFetchVersion" est vrai
 *      des que currentChannel est "alpha"/"beta", sans regarder la version
 *      candidate elle-meme
 *   3. le provider essaie beta.yml sur v8.0.0 -> 404
 *   4. il fallback sur latest.yml -> retourne 8.0.0 (stable)
 *   5. l'utilisateur beta se voit proposer la stable (ou, avec notre filtre,
 *      ne voit rien — mais ne voit pas non plus la nouvelle beta)
 *
 * Solution : on court-circuite tout ce mecanisme en pointant generic provider
 * directement sur l'URL des assets de la derniere prerelease beta. Plus
 * d'ambiguite, plus de fallback cross-canal.
 *
 * A appeler AVANT chaque checkForUpdates() cote beta.
 */
async function pinBetaFeedUrl(au: AutoUpdater): Promise<void> {
  if (updaterChannel !== "beta") return;
  try {
    const res = await fetchWithTimeout(
      `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/releases?per_page=30`,
      undefined,
      { headers: { Accept: "application/vnd.github+json" } },
    );
    if (!res.ok) {
      logger.warn(
        `[Updater] GitHub releases API returned ${res.status} — keeping existing feed`,
      );
      return;
    }
    const releases = (await res.json()) as Array<{
      tag_name: string;
      draft: boolean;
      prerelease: boolean;
    }>;
    // L'API GitHub renvoie les releases triees par date de creation decroissante,
    // donc .find() donne bien la plus recente qui matche.
    const latestBeta = releases.find(
      (r) => !r.draft && r.prerelease && r.tag_name.includes("-beta"),
    );
    if (!latestBeta) {
      logger.warn("[Updater] No beta release found via GitHub API");
      return;
    }
    const base = `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}/releases/download/${latestBeta.tag_name}/`;
    au.setFeedURL({
      provider: "generic",
      url: base,
      channel: "beta",
    });
    logger.info(
      `[Updater] Pinned beta feed to ${latestBeta.tag_name} (${base})`,
    );
  } catch (err) {
    logger.warn(
      `[Updater] Failed to pin beta feed URL: ${
        err instanceof Error ? err.message : String(err)
      }`,
    );
  }
}

/**
 * Point d'entree unique pour tous les checks (auto startup, auto periodique,
 * manuel). Assure que le feed beta est rafraichi AVANT le check : si une
 * nouvelle beta est publiee entre deux checks, elle sera vue au check suivant.
 *
 * Pour le canal stable : pinBetaFeedUrl ne fait rien, on utilise le GitHub
 * provider standard (qui fonctionne correctement via /releases/latest quand
 * allowPrerelease=false).
 */
export async function checkForUpdates(): Promise<void> {
  const au = getAutoUpdater();
  if (!au) return;
  await pinBetaFeedUrl(au);
  await au.checkForUpdates();
}

/**
 * Declenche le download depuis le renderer (pastille in-app).
 * Reutilise le meme code path que le flux automatique : on bascule
 * downloadInProgress=true, on broadcast l'etat "downloading", puis on
 * laisse electron-updater faire son travail. Les events download-progress
 * et update-downloaded mettront a jour l'etat au fur et a mesure.
 */
export async function downloadUpdate(): Promise<void> {
  const au = getAutoUpdater();
  if (!au) throw new Error("Updater unavailable");
  if (downloadInProgress) return;
  downloadInProgress = true;
  setUpdateState({ status: "downloading", percent: 0, errorMessage: null });
  try {
    await au.downloadUpdate();
  } catch (err) {
    downloadInProgress = false;
    const message = err instanceof Error ? err.message : String(err);
    setUpdateState({ status: "error", errorMessage: message });
    throw err;
  }
}

/**
 * Quit + install : "Restart to update", dans la pastille comme dans le dialog
 * tray, une fois l'update telecharge.
 */
export function installUpdate(): void {
  const au = getAutoUpdater();
  if (!au) return;
  au.quitAndInstall(true, true);
}

export function setupTray(getWin: () => Electron.BrowserWindow | null) {
  const iconPath = getTrayIconPath();

  if (!iconPath) {
    console.warn("[Tray] icon not found; check extraResources and paths");
    return;
  }

  // S'assure que l'updater est initialise AVANT de construire le menu : c'est
  // lui qui renseigne updaterChannel, qu'on affiche dans le tooltip.
  getAutoUpdater();

  const trayIcon = nativeImage.createFromPath(iconPath);
  tray = new Tray(trayIcon);
  tray.setToolTip(
    `Skin Picker — v${app.getVersion()} (${channelLabel()})`,
  );

  // `isFocused()` n'est PAS exploitable ici : ouvrir le menu du tray (ou
  // cliquer sur son icone) donne le focus au shell Windows, donc la fenetre
  // est deja vue comme "non focus" quand le handler tourne. Avec l'ancienne
  // condition `isVisible() && isFocused()`, "Hide App" tombait
  // systematiquement dans la branche else et re-affichait la fenetre au lieu
  // de la masquer.
  //
  // Une fenetre reduite reste "visible" au sens d'Electron alors que pour
  // l'utilisateur elle est rangee : on la traite comme masquee, ce qui
  // correspond a ce que fait showWindow (restore + show).
  const isWindowShown = () => {
    const w = getWin();
    return !!w && !w.isDestroyed() && w.isVisible() && !w.isMinimized();
  };

  const showWindow = () => {
    const w = getWin();
    if (!w || w.isDestroyed()) return;
    if (w.isMinimized()) w.restore();
    w.show();
    w.focus();
  };

  const hideWindow = () => {
    const w = getWin();
    if (!w || w.isDestroyed()) return;
    w.hide();
  };

  // Clic sur l'icone du tray : bascule d'apres l'etat reel de la fenetre. Pas
  // d'ecoute de "double-click" : Windows envoie d'abord un "click", la seconde
  // bascule annulerait la premiere.
  const toggleWindow = () => {
    if (isWindowShown()) hideWindow();
    else showWindow();
  };

  const manualCheckForUpdates = async () => {
    const au = getAutoUpdater();

    if (!au) {
      showDialog(getWin, {
        type: "info",
        title: "Skin Picker",
        message: app.isPackaged
          ? "Auto-update unavailable."
          : "Updates unavailable in dev",
      });
      return;
    }

    if (manualCheckInFlight) return;

    if (downloadInProgress) {
      showDialog(getWin, {
        type: "info",
        title: "Skin Picker",
        message: "An update is already downloading",
        detail: "Please wait for the current download to finish.",
      });
      return;
    }

    manualCheckInFlight = true;
    let downloading = false;
    logger.info(`[Updater] Manual check requested (channel=${updaterChannel})`);

    // Pointe sur la derniere prerelease beta avant de lancer le check.
    // No-op pour le canal stable. Voir pinBetaFeedUrl pour le pourquoi.
    await pinBetaFeedUrl(au);

    // On ne peut PAS se baser sur la valeur de retour de checkForUpdates :
    //   - result.downloadPromise n'est renseigne que si autoDownload=true
    //   - result.updateInfo est toujours renseigne (meme quand on est a jour),
    //     du coup impossible de savoir "update dispo ou non" juste avec ca.
    // Solution fiable : on ecoute les events update-available / update-not-available
    // qui sont emis par electron-updater a l'issue de sa logique interne (semver
    // compare, canal, allowDowngrade, etc.).
    type Outcome =
      | { kind: "available"; info: UpdateInfo }
      | { kind: "not-available" }
      | { kind: "error"; error: Error };

    const outcome = await new Promise<Outcome>((resolve) => {
      let settled = false;
      const cleanup = () => {
        au.removeListener("update-available", onAvailable);
        au.removeListener("update-not-available", onNotAvailable);
        au.removeListener("error", onError);
      };
      const onAvailable = (info: UpdateInfo) => {
        if (settled) return;
        settled = true;
        cleanup();
        // Protege contre le fallback cross-canal d'electron-updater v6
        // (cf. commentaire de isVersionForChannel).
        if (!isVersionForChannel(info.version, updaterChannel)) {
          logger.info(
            `[Updater] Ignoring cross-channel release v${info.version} (current channel "${updaterChannel}")`,
          );
          resolve({ kind: "not-available" });
          return;
        }
        resolve({ kind: "available", info });
      };
      const onNotAvailable = () => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve({ kind: "not-available" });
      };
      const onError = (err: Error) => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve({ kind: "error", error: err });
      };

      au.on("update-available", onAvailable);
      au.on("update-not-available", onNotAvailable);
      au.on("error", onError);

      au.checkForUpdates().catch((err: unknown) => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve({
          kind: "error",
          error: err instanceof Error ? err : new Error(String(err)),
        });
      });
    });

    try {
      const current = app.getVersion();

      if (outcome.kind === "error") {
        throw outcome.error;
      }

      if (outcome.kind === "not-available") {
        await showDialog(getWin, {
          type: "info",
          title: "Skin Picker",
          message: "You're up to date",
          detail: `Current version: ${current}\nChannel: ${channelLabel()}`,
          buttons: ["OK"],
        });
        return;
      }

      const latest = outcome.info.version;
      const { response } = await showDialog(getWin, {
        type: "question",
        title: "Skin Picker",
        message: "Update available",
        detail:
          `A new ${channelLabel()} version is available.\n\n` +
          `Current: ${current}\nNew: ${latest}\n\n` +
          `Download it now?`,
        buttons: ["Download", "Later"],
        defaultId: 0,
        cancelId: 1,
      });

      if (response !== 0) {
        logger.info("[Updater] User postponed download");
        return;
      }

      downloadInProgress = true;
      downloading = true;
      // La suite se joue via le handler "update-downloaded" qui proposera
      // l'installation quand le download sera fini.
      await au.downloadUpdate();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      logger.error(`[Updater] Manual check failed: ${message}`);
      downloadInProgress = false;
      await showDialog(getWin, {
        type: "error",
        title: "Skin Picker",
        message: downloading ? "Update failed" : "Couldn't check for updates",
        detail: "Check your internet connection, then try again.",
      });
    } finally {
      manualCheckInFlight = false;
    }
  };

  const refreshTrayMenu = () => {
    const shown = isWindowShown();
    // L'action est figee en meme temps que le libelle : "Hide App" masque
    // toujours, "Show App" affiche toujours. Si l'etat change pendant que le
    // menu est ouvert (la fenetre se masque seule au lancement d'une partie),
    // le clic reste coherent avec ce que l'utilisateur a lu — et les deux
    // operations sont idempotentes.
    const menu = Menu.buildFromTemplate([
      {
        label: shown ? "Hide App" : "Show App",
        click: shown ? hideWindow : showWindow,
      },
      { type: "separator" },
      { label: "Check for Updates", click: manualCheckForUpdates },
      { type: "separator" },
      { label: "Quit", role: "quit" },
    ]);
    tray!.setContextMenu(menu);
  };

  tray.on("click", toggleWindow);
  tray.on("balloon-click", () => {
    if (!inviteNotice) return;
    showWindow();
    getWin()?.webContents.send("open-premade");
  });
  refreshTrayMenu();

  // Le menu etait construit une seule fois, au demarrage : son libelle restait
  // bloque sur l'etat initial de la fenetre pour toute la duree de la session.
  // On le reconstruit a chaque changement de visibilite — ce qui couvre le
  // toggle depuis le tray comme les show/hide pilotes par la phase de jeu
  // (la fenetre se masque en partie et revient au lobby).
  const win = getWin();
  if (win) {
    win.on("show", refreshTrayMenu);
    win.on("hide", refreshTrayMenu);
    win.on("minimize", refreshTrayMenu);
    win.on("restore", refreshTrayMenu);
  }
}

/** Premiere fermeture par la croix : dire que l'app tourne encore, et comment la quitter. */
export function showTrayHint(): void {
  inviteNotice = false;
  tray?.displayBalloon({
    title: "Skin Picker",
    content: "Still running here. Right-click, then Quit, to close it.",
  });
}

/** Invitation recue pendant que l'app est derriere LoL. */
export function showInviteNotice(fromName: string): void {
  inviteNotice = true;
  tray?.displayBalloon({
    title: `${fromName} invites you to their room`,
    content: "Click here to join them in Skin Picker.",
    // L'app joue deja le sien, que le joueur peut couper.
    noSound: true,
    respectQuietTime: true,
  });
}

/**
 * Branche les handlers electron-updater une bonne fois pour toutes.
 * Les events utilises ici ne servent QUE au flux automatique (check au boot,
 * check periodique toutes les 4h) : le flux manuel est entierement pilote
 * par les promesses dans manualCheckForUpdates.
 */
export function updaterHooks(getWin: () => Electron.BrowserWindow | null) {
  // On stocke la reference window AVANT le early-return pour que les
  // broadcasts fonctionnent meme en dev (ou getAutoUpdater retourne null) :
  // le renderer recevra "unavailable" et la pastille restera cachee.
  broadcastWin = getWin;

  const au = getAutoUpdater();
  if (!au) {
    setUpdateState({
      status: "unavailable",
      currentVersion: app.getVersion(),
      channel: null,
    });
    return;
  }
  if (listenersRegistered) return;
  listenersRegistered = true;

  // Etat initial : on sait dans quel canal on est, on est a jour par defaut
  // jusqu'a preuve du contraire (premier check au demarrage, dans 10s).
  setUpdateState({
    status: "idle",
    currentVersion: app.getVersion(),
    channel: updaterChannel,
    newVersion: null,
    percent: null,
    errorMessage: null,
  });

  // Pas d'etat pour une verification en cours ou ratee (hors ligne) : la pastille
  // d'une version deja annoncee disparaissait toutes les 15 minutes.
  au.on("error", (err: Error) => {
    logger.error(`[Updater] Error: ${err?.message ?? err}`);
    if (!downloadInProgress) return;
    downloadInProgress = false;
    setUpdateState({
      status: "error",
      errorMessage: err?.message ?? String(err),
    });
  });

  au.on("update-not-available", (info: UpdateInfo) => {
    logger.info(
      `[Updater] Up to date (auto check) — current ${app.getVersion()}, server ${info.version}`,
    );
    setUpdateState({ status: "not-available", newVersion: null });
  });

  au.on("update-available", async (info: UpdateInfo) => {
    logger.info(
      `[Updater] Update available (${info.version}) on channel "${updaterChannel}"`,
    );

    // Garde-fou contre le fallback cross-canal (cf. isVersionForChannel) :
    // si electron-updater nous sert une stable alors qu'on est en beta (ou
    // l'inverse), on ignore silencieusement — pas de download automatique
    // ET pas de broadcast vers le renderer (sinon la pastille s'afficherait
    // pour une version du mauvais canal).
    if (!isVersionForChannel(info.version, updaterChannel)) {
      logger.info(
        `[Updater] Ignoring cross-channel release v${info.version} (current channel "${updaterChannel}")`,
      );
      setUpdateState({ status: "not-available", newVersion: null });
      return;
    }

    // Une verification periodique ne ramene pas a "Download" une version en
    // cours de telechargement ou deja prete.
    if (
      downloadInProgress ||
      (currentUpdateState.status === "downloaded" &&
        currentUpdateState.newVersion === info.version)
    ) {
      return;
    }

    // Broadcast IMMEDIAT : la pastille s'affiche meme en flux manuel (tray)
    // ou quand l'auto-download n'a pas encore commence.
    setUpdateState({
      status: "available",
      newVersion: info.version,
      errorMessage: null,
    });

    track("update_available", {
      from: app.getVersion(),
      to: info.version,
      channel: updaterChannel,
    });

    // Plus d'auto-download : la pastille in-app reste sur "available" et
    // c'est l'utilisateur qui decide quand telecharger (via le bouton du
    // popup pastille, ou via le tray "Check for Updates" qui demande
    // confirmation). Permet d'augmenter la frequence des checks sans rendre
    // l'experience intrusive.
  });

  au.on("download-progress", (p: ProgressInfo) => {
    const pct = Math.round(p.percent);
    logger.info(`[Updater] Downloading ${pct} %`);
    setUpdateState({ status: "downloading", percent: pct });
  });

  au.on("update-downloaded", async (info: UpdateDownloadedEvent) => {
    logger.info(`[Updater] Update downloaded: v${info.version}`);
    downloadInProgress = false;

    setUpdateState({
      status: "downloaded",
      newVersion: info.version,
      percent: 100,
    });

    track("update_downloaded", {
      version: info.version,
      channel: updaterChannel,
    });

    // Le dialog OS "Restart to update" ne s'affiche QUE si l'utilisateur
    // a declenche le download via le tray (manualCheckInFlight=true).
    // Si le download vient de la pastille in-app, on laisse le composant
    // gerer l'install via son propre bouton — sinon double UX (dialog OS
    // + popup pastille proposant tous les deux d'installer).
    if (!manualCheckInFlight) {
      logger.info(
        "[Updater] Download triggered from in-app chip — skipping OS dialog",
      );
      return;
    }

    const { response } = await showDialog(getWin, {
      type: "question",
      title: "Skin Picker",
      message: "Update ready to install",
      detail:
        `Version ${info.version} has been downloaded (${channelLabel()} channel).\n\n` +
        `"Restart to update" applies it now.\n` +
        `"Later" keeps you on the current version — the update will be applied when you quit the app.`,
      buttons: ["Restart to update", "Later"],
      defaultId: 0,
      cancelId: 1,
    });

    if (response === 0) {
      track("update_installed", { version: info.version });
      // isSilent=true, isForceRunAfter=true : installe silencieusement puis relance.
      au.quitAndInstall(true, true);
    } else {
      // L'utilisateur a choisi "Later" : on arme l'install sur quit, ce qui
      // laisse une porte de sortie propre sans forcer la main.
      au.autoInstallOnAppQuit = true;
      logger.info("[Updater] User chose 'Later' — will install on next quit");
    }
  });
}

