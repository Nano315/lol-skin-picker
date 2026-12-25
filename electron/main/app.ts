import { app, Menu } from "electron";

import {
  LcuWatcher,
  type LcuStatus,
  type LockCreds,
} from "../services/lcuWatcher";
import { GameflowService } from "../services/gameflow.service";
import { SkinsService } from "../services/skins.service";
import { ChampionLibraryService } from "../services/championLibrary.service";
import { ReadyCheckService } from "../services/readyCheck.service";
import { WardsService } from "../services/wards.service";
import { skinLineService } from "../services/skinLineService";
import { logger } from "../logger";

import { createMainWindow, getMainWindow } from "./windows/mainWindow";
import {
  computePresentation,
  type PresentationState,
} from "./windows/presentation";
import { hardenWebContents } from "./windows/harden";
import { broadcast } from "./windows/broadcast";
import {
  destroyCompanionWindow,
  hideCompanionWindow,
  showCompanionWindow,
} from "./windows/companionWindow";
import {
  clearCompanionDismissal,
  isCompanionDismissed,
  onCompanionDismissalChange,
} from "./windows/companionDismissal";
import {
  getCompanionPrefs,
  initCompanionPrefs,
  onCompanionPrefsChange,
} from "./companionSettings";
import {
  initHotkeys,
  releaseHotkeys,
  setHotkeysActive,
  type HotkeyAction,
} from "./hotkeys";
import { getAllExclusions, onExclusionsChange } from "./exclusions";
import { registerAllIpc } from "./ipc";
import {
  setupTray,
  showTrayHint,
  updaterHooks,
  checkForUpdates as checkForUpdatesPinned,
} from "./windows/tray";
import { setOpenAtLogin, startedHidden } from "./openAtLogin";
import { initJoinLinks, receiveJoinLink } from "./joinLink";
import { loadSettings, saveSettings } from "./settings";
import { initTelemetry, track } from "./telemetry";
import path from "node:path";

// Dev only: isole le profil et le cache Chromium
if (!app.isPackaged) {
  const devUserData = path.join(app.getPath("appData"), "lol-skin-picker-dev");
  app.setPath("userData", devUserData);
  app.commandLine.appendSwitch(
    "disk-cache-dir",
    path.join(devUserData, "Cache")
  );
  app.commandLine.appendSwitch("disable-gpu-shader-disk-cache"); // evite le cache GPU
}

logger.info("[App] Initialisation de l'application");

// Aptabase's SDK requires initialize() to run BEFORE app.whenReady() fires;
// calling it later disables tracking silently.
initTelemetry();

const lcu = new LcuWatcher();
const gameflow = new GameflowService();
const skins = new SkinsService();
const championLibrary = new ChampionLibraryService(lcu);
const readyCheck = new ReadyCheckService();
const wards = new WardsService();

// AUTO-UPDATE: Interval reference for cleanup on quit
let updateCheckInterval: NodeJS.Timeout | null = null;

/** L'app est en train de quitter : la croix ne doit plus etre annulee. */
let quitting = false;

/** Fenetre principale masquee par l'app, pas par le joueur (cf. `computePresentation`). */
let mainHiddenByApp = startedHidden;

/**
 * Action de raccourci -> methode du service. Une table plutot qu'une cascade de
 * ternaires : ajouter une quatrieme action devient une ligne, et l'exhaustivite
 * est verifiee par le type au lieu de retomber silencieusement dans le `else`.
 */
const REROLL_BY_ACTION: Record<
  HotkeyAction,
  (svc: SkinsService) => Promise<unknown>
> = {
  both: (svc) => svc.rerollSkin(),
  skin: (svc) => svc.rerollSkinOnly(),
  chroma: (svc) => svc.rerollChroma(),
};

/**
 * Les preferences du sidecar vivent dans `companionSettings` (cache synchrone,
 * lu une fois au demarrage). On s'abonne ici pour reagir a un changement
 * immediatement : activer l'option en pleine champ select doit faire apparaitre
 * la fenetre sans attendre la partie suivante.
 */
onCompanionPrefsChange((prefs) => {
  // Option decochee : on ferme pour de bon plutot que masquer, sinon une
  // fenetre invisible resterait en memoire jusqu'a la fermeture de l'app.
  if (!prefs.enabled) destroyCompanionWindow();
  // Rallumer l'option en pleine draft est une demande explicite : elle prime
  // sur une croix cliquee plus tot dans la meme draft.
  else clearCompanionDismissal();
  applyPresentation();
});

/** La croix du sidecar est une entree de la machine a etats, pas un `hide()`. */
onCompanionDismissalChange(applyPresentation);

onExclusionsChange((all) => {
  skins.setExclusions(all);
  broadcast("exclusions-changed", all);
});

/**
 * Applique l'etat de presentation calcule aux fenetres reelles.
 *
 * Toute la logique du "qui est visible quand" vit dans `computePresentation`
 * (fonction pure, testee) — ici on ne fait qu'executer sa decision. Avant, la
 * regle etait recopiee dans les handlers `status` et `phase`, avec des
 * conditions legerement differentes des deux cotes.
 */
function applyPresentation(): PresentationState {
  const prefs = getCompanionPrefs();
  const target = computePresentation({
    companionEnabled: prefs.enabled,
    lcuConnected: lcu.isConnected(),
    phase: gameflow.phase,
    companionDismissed: isCompanionDismissed(),
    mainHiddenByApp,
  });

  // Le sidecar d'abord : en champ select il remplace la fenetre principale, et
  // l'ouvrir avant de masquer l'autre evite un clignotement du bureau entre
  // les deux.
  if (target.companion === "shown") {
    void showCompanionWindow().catch((err) =>
      logger.warn("[Companion] ouverture impossible", err)
    );
  } else {
    hideCompanionWindow();
  }

  // Les raccourcis globaux vivent exactement le temps du sidecar : ils sont
  // captes pour tout le systeme, on ne les garde pas une seconde de plus que
  // la fenetre qui les documente.
  setHotkeysActive(target.companion === "shown" && prefs.hotkeysEnabled);

  const win = getMainWindow();
  if (!win || win.isDestroyed()) return target;

  if (target.main === "shown") {
    logger.info(`[App] Fenetre principale affichee (phase=${gameflow.phase})`);
    // Le joueur est dans LoL : elle revient sans prendre le focus.
    win.showInactive();
  } else if (target.main === "hidden" && win.isVisible()) {
    logger.info(`[App] Fenetre principale masquee (phase=${gameflow.phase})`);
    mainHiddenByApp = true;
    win.hide();
  }
  return target;
}

async function createWindowWithPrefs() {
  const settings = await loadSettings();
  const w = await createMainWindow(settings);

  Menu.setApplicationMenu(null);
  setupTray(getMainWindow);

  // persist taille et place (debounce leger)
  let persistTimer: NodeJS.Timeout | null = null;
  let trayHintSeen = settings.trayHintSeen ?? false;
  const persist = () => {
    // Reduite, elle ne dit plus si elle etait agrandie.
    if (w.isDestroyed() || w.isMinimized()) return;
    // Tout en une ecriture : la croix change aussi `trayHintSeen`, et deux
    // `saveSettings` simultanes s'ecraseraient.
    saveSettings({
      mainBounds: w.getNormalBounds(),
      mainMaximized: w.isMaximized(),
      trayHintSeen,
    }).catch(() => {});
  };
  const persistSoon = () => {
    if (persistTimer) clearTimeout(persistTimer);
    persistTimer = setTimeout(persist, 300);
  };
  w.on("move", persistSoon);
  w.on("resize", persistSoon);
  w.on("hide", persist);

  // La croix range l'app pres de l'horloge : le tirage doit encore avoir lieu a
  // la partie suivante. Seuls "Quit" et l'installation d'une mise a jour
  // ferment vraiment.
  w.on("close", (event) => {
    if (quitting) return;
    event.preventDefault();
    if (!trayHintSeen) {
      trayHintSeen = true;
      showTrayHint();
    }
    w.hide();
  });
  w.on("show", () => {
    mainHiddenByApp = false;
  });

  if (startedHidden) {
    logger.info("[App] Lancee par Windows : la fenetre attend l'ouverture de LoL");
    // Pas avant : `maximize()` l'afficherait.
    if (settings.mainMaximized) w.once("show", () => w.maximize());
    return;
  }
  logger.info("[App] Fenetre principale affichee (demarrage)");
  // Dans cet ordre, sinon elle apparait en petit avant de s'agrandir.
  if (settings.mainMaximized) w.maximize();
  w.show();
}

function wireDomainEvents() {
  // Evite de re-emettre lcu_connected/disconnected si lcuWatcher publie
  // plusieurs fois le meme status (reconnexions silencieuses).
  let lastTrackedStatus: LcuStatus | null = null;

  // 1. Gestion de la connexion globale au client LoL
  lcu.on("status", (status: LcuStatus, creds?: LockCreds) => {
    broadcast("lcu-status", status);

    if (status !== lastTrackedStatus) {
      lastTrackedStatus = status;
      if (status === "connected") track("lcu_connected");
      else if (status === "disconnected") track("lcu_disconnected");
    }

    if (status === "connected" && creds) {
      // Le client vient de s'ouvrir : on demarre les services
      gameflow.setCreds(creds);
      skins.setCreds(creds);
      skins.start();
      // Un autre compte a pu ouvrir LoL : sa Library n'est pas la meme.
      championLibrary.invalidateCache();
      readyCheck.setCreds(creds);
      wards.setCreds(creds);
    } else {
      // Le client s'est ferme : on arrete tout.
      gameflow.stop();
      skins.stop();
      readyCheck.setCreds(null);
      wards.setCreds(null);
    }

    // Une seule source de verite pour la visibilite, dans les deux branches. A
    // la connexion, la phase est encore inconnue : la fenetre principale ne
    // bouge qu'a la premiere phase lue.
    applyPresentation();
  });

  // Auto-roll du ward au lock du champion. Le SkinsService emet
  // `champion-locked` sur l'edge montant (false → true). On respecte le
  // matchLock global ici plutot que dans WardsService pour eviter le
  // couplage inter-services.
  skins.on("champion-locked", () => {
    if (skins.getMatchLock()) {
      logger.debug("[App] champion-locked reçu mais matchLock actif, skip ward auto-roll");
      return;
    }
    void wards.rollAndApply();
  });

  // ---------------------------------------------------------
  // 2. AJOUT : Gestion de la visibilite selon la phase de jeu
  // ---------------------------------------------------------
  gameflow.on("phase", (phase: string) => {
    // "InProgress" signifie que le joueur est en partie (ou ecran de chargement).
    // C'est aussi le seul moment où on peut affirmer que le skin sélectionné
    // a vraiment été "joué" — pendant le champ select l'utilisateur peut
    // reroll/hover une douzaine d'options avant de se décider, et persister
    // chacune polluerait l'historique du carrousel standby de Solo. Le commit
    // unique ici résout ça.
    if (phase === "InProgress") {
      skins
        .commitSelectionToHistory()
        .catch((err) =>
          logger.warn("[Skins] commitSelectionToHistory failed", err)
        );
    }
    // Apres le commit, qui lit la selection que `onPhase` oublie.
    skins.onPhase(phase);

    // La croix du sidecar ne vaut que pour la draft en cours : des qu'on en
    // sort, elle est oubliee. A faire AVANT `applyPresentation`, qui la lit.
    if (phase !== "ChampSelect") clearCompanionDismissal();

    // La visibilite (masquer en partie, reafficher au retour, montrer le
    // sidecar en draft) est entierement deleguee a la machine a etats.
    applyPresentation();
  });
}

// Filet de securite global. C'est le SEUL point de durcissement : `app.on
// ("web-contents-created")` se declenche pendant `new BrowserWindow(...)`,
// avant tout chargement, donc chaque fenetre est couverte par construction.
// Appeler `hardenWebContents` fenetre par fenetre laissait la protection
// dependre du fait qu'on y pense — et une fenetre oubliee ne se voyait pas :
// elle heritait de garde-fous plus faibles, en silence.
app.on("web-contents-created", (_event, contents) => {
  hardenWebContents(contents);
});

const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  logger.warn("[App] Deuxieme instance detectee, fermeture de l'app");
  app.quit();
} else {
  initJoinLinks();

  app.on("second-instance", (_event, argv) => {
    // Avant la fenetre : la room se rejoint meme quand celle-ci reste masquee.
    receiveJoinLink(argv);

    // Relancer le raccourci ramene la fenetre, meme rangee par la croix ou avec
    // LoL ferme. En partie, ou pendant une draft avec le sidecar, elle attend
    // la fin.
    if (applyPresentation().main === "hidden") {
      mainHiddenByApp = true;
      return;
    }
    const win = getMainWindow();
    if (!win || win.isDestroyed()) return;
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  });

  app.whenReady().then(async () => {
    logger.info("[App] Application prete, initialisation des services");

    // Initialize skin line service (Story 6.1) - fetches CDragon data if cache expired.
    // Non attendu : la fenetre doit s'ouvrir meme quand CommunityDragon ne repond pas.
    void skinLineService.initialize();

    // Restore the persisted auto-accept preference before any phase event fires.
    const persistedSettings = await loadSettings();
    readyCheck.setAutoAccept(persistedSettings.autoAcceptMatch ?? false);

    // Idem pour le sidecar : la preference doit etre connue avant le premier
    // calcul de presentation, sinon un demarrage en pleine champ select
    // ouvrirait la fenetre principale au lieu du sidecar.
    await initCompanionPrefs();

    // Avant le premier tirage, qui doit deja les respecter.
    skins.setExclusions(await getAllExclusions());

    // Les rerolls sont declenches directement sur le service : passer par un
    // renderer ferait dependre un raccourci global de la presence d'une
    // fenetre, alors que SkinsService est la source de verite et porte deja
    // ses propres gardes (match lock, pool vide).
    initHotkeys((action: HotkeyAction) => {
      void REROLL_BY_ACTION[action](skins).catch((err) =>
        logger.warn(`[Hotkeys] reroll ${action} echoue`, err)
      );
    });

    // Same idea for the ward auto-roll toggle — populates the service before
    // the first champion-lock can fire.
    await wards.initFromSettings();

    // Apply the persisted (or default) openAtLogin preference to the OS login
    // items registry. Without this step, a fresh install would display "Run on
    // startup = true" in Settings while the OS hasn't been told to launch the
    // app — the toggle would be a lie. On first launch we also persist the
    // default so subsequent reads are stable and the user can flip it off.
    if (!app.isPackaged) {
      logger.debug("[App] Dev build: skip openAtLogin OS sync");
    } else {
      const openAtLoginPref = persistedSettings.openAtLogin ?? true;
      setOpenAtLogin(openAtLoginPref);
      if (persistedSettings.openAtLogin === undefined) {
        await saveSettings({ openAtLogin: openAtLoginPref });
      }
    }

    registerAllIpc({
      lcu,
      gameflow,
      skins,
      championLibrary,
      readyCheck,
      wards,
      getWin: getMainWindow,
    });
    wireDomainEvents();
    updaterHooks(getMainWindow);

    await createWindowWithPrefs();

    lcu.start();

    // AUTO-UPDATE: Check 10s after startup (AC: 1)
    // On passe par checkForUpdatesPinned (pas directement par getAutoUpdater) :
    // sur le canal beta, ca force d'abord la resolution de la derniere
    // prerelease via l'API GitHub, pour contourner le bug d'iteration du
    // GitHubProvider. Sur stable, c'est un simple passe-plat.
    setTimeout(() => {
      logger.info("[Updater] Auto-check at startup");
      checkForUpdatesPinned().catch((err) => {
        console.error("[Updater] Startup check failed:", err);
      });
    }, 10000);

    // AUTO-UPDATE: Check every 15 minutes.
    // L'auto-download a ete supprime (cf. updaterHooks dans tray.ts) :
    // les checks ne font plus que mettre a jour l'etat de la pastille
    // in-app. On peut donc se permettre une frequence elevee sans rien
    // imposer a l'utilisateur. 15 min = 4 req/h vers l'API GitHub par
    // user, bien en dessous du rate limit non-authentifie de 60/h/IP.
    updateCheckInterval = setInterval(() => {
      logger.info("[Updater] Periodic check (15min interval)");
      checkForUpdatesPinned().catch((err) => {
        console.error("[Updater] Periodic check failed:", err);
      });
    }, 900000); // 15 minutes in ms
  });
}

// AUTO-UPDATE: Cleanup interval on quit
app.on("before-quit", () => {
  quitting = true;
  if (updateCheckInterval) {
    clearInterval(updateCheckInterval);
    updateCheckInterval = null;
  }
});

// Un raccourci global reste enregistre aupres de l'OS tant qu'on ne le libere
// pas : sans ca, Alt+R resterait capte apres la fermeture de l'app.
app.on("will-quit", releaseHotkeys);


app.on("window-all-closed", () => process.platform !== "darwin" && app.quit());
