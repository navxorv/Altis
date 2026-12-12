import { invoke } from "@tauri-apps/api/core";
import { isTauriRuntime } from "./lib/tauri";
import { previewApi } from "./lib/previewMock";
import type {
  AccountView,
  PresenceView,
  GameInfo,
  Settings,
  ServerPage,
  GameCard,
  PlaceCard,
  Outfit,
  Favorite,
  NexusStatus,
  Recent,
  VipLink,
  ClientVersion,
  QuickLoginSession,
  QuickLoginPollResult,
  AccountHealth,
  ActiveClient,
  UserLookup,
  FriendRequestItem,
  MassFriendResult,
  WeaoVersions,
  WeaoExploit,
  LogEntry,
} from "./types";

function call<T>(
  cmd: string,
  args?: Record<string, unknown>,
  fallback?: () => Promise<T>
): Promise<T> {
  if (!isTauriRuntime() && fallback) {
    return fallback();
  }
  return invoke<T>(cmd, args);
}

export const api = {
  unlock: (password: string) =>
    call<AccountView[]>("unlock", { password }, () => previewApi.unlock()),

  listAccounts: () =>
    call<AccountView[]>("list_accounts", undefined, () => previewApi.listAccounts()),

  addAccount: (cookie: string) =>
    call<AccountView>("add_account", { cookie }, () => previewApi.addAccount(cookie)),

  addAccountsBulk: (cookies: string[]) =>
    call<{ added: AccountView[]; failed: number }>(
      "add_accounts_bulk",
      { cookies },
      () => previewApi.addAccountsBulk(cookies)
    ),
  openBulkLoginWindow: (username: string, password: string) =>
    call<string>("open_bulk_login_window", { username, password }),
  pollBulkLogin: (label: string, username: string, password: string) =>
    call<{ status: "pending" | "closed" | "success"; account: AccountView | null }>("poll_bulk_login", { label, username, password }),
  closeBulkLoginWindow: (label: string) =>
    call<void>("close_bulk_login_window", { label }),

  openLoginWindow: () =>
    call<void>("open_login_window", undefined, () => previewApi.openLoginWindow()),
  checkLogin: () =>
    call<AccountView | null>("check_login", undefined, () => previewApi.checkLogin()),
  closeLoginWindow: () =>
    call<void>("close_login_window", undefined, () => previewApi.closeLoginWindow()),

  removeAccount: (userId: number) =>
    call<void>("remove_account", { userId }, () => previewApi.removeAccount(userId)),

  updateAccount: (
    userId: number,
    fields: { alias?: string; description?: string; group?: string }
  ) =>
    call<AccountView>("update_account", { userId, ...fields }, () =>
      previewApi.updateAccount(userId, fields)
    ),

  getRobux: (userId: number) =>
    call<number>("get_robux", { userId }, () => previewApi.getRobux(userId)),

  getPresences: () =>
    call<PresenceView[]>("get_presences", undefined, () => previewApi.getPresences()),

  getThumbnails: () =>
    call<{ user_id: number; image_url: string }[]>(
      "get_thumbnails",
      undefined,
      () => previewApi.getThumbnails()
    ),

  getGameInfo: (placeId: number) =>
    call<GameInfo>("get_game_info", { placeId }, () => previewApi.getGameInfo(placeId)),

  launchGame: (userId: number, placeId: number, jobId: string) =>
    call<string>("launch_game", { userId, placeId, jobId }, () =>
      previewApi.launchGame(userId, placeId)
    ),

  revealCookie: (userId: number) =>
    call<string>("reveal_cookie", { userId }, () => previewApi.revealCookie()),

  setPassword: (newPassword: string) =>
    call<void>("set_password", { newPassword }, () => previewApi.setPassword()),

  saveLaunch: (userId: number, placeId: number | null, jobId: string) =>
    call<AccountView>("save_launch", { userId, placeId, jobId }, () =>
      previewApi.saveLaunch(userId, placeId, jobId)
    ),
  setAutoRelaunch: (userId: number, enabled: boolean) =>
    call<AccountView>("set_auto_relaunch", { userId, enabled }, () =>
      previewApi.setAutoRelaunch(userId, enabled)
    ),
  reorderAccounts: (orderedIds: number[]) =>
    call<void>("reorder_accounts", { orderedIds }, () =>
      previewApi.reorderAccounts(orderedIds)
    ),
  revealPassword: (userId: number) =>
    call<string>("reveal_password", { userId }, () => previewApi.revealPassword()),
  setAccountPassword: (userId: number, password: string) =>
    call<AccountView>("set_account_password", { userId, password }, () =>
      previewApi.setAccountPassword(userId)
    ),
  getRecents: () =>
    call<Recent[]>("get_recents", undefined, () => previewApi.getRecents()),
  addRecent: (placeId: number, name: string) =>
    call<Recent[]>("add_recent", { placeId, name }, () =>
      previewApi.addRecent(placeId, name)
    ),
  parseVipLink: (input: string) =>
    call<VipLink | null>("parse_vip_link", { input }, () => previewApi.parseVipLink()),

  setDisplayName: (userId: number, name: string) =>
    call<void>("set_display_name", { userId, name }, () => previewApi.setDisplayName()),
  setFollowPrivacy: (userId: number, privacy: string) =>
    call<void>("set_follow_privacy", { userId, privacy }, () =>
      previewApi.setFollowPrivacy()
    ),
  changePassword: (userId: number, current: string, next: string) =>
    call<void>("change_password", { userId, current, new: next }, () =>
      previewApi.changePassword()
    ),
  changeEmail: (userId: number, password: string, email: string) =>
    call<void>("change_email", { userId, password, email }, () =>
      previewApi.changeEmail()
    ),
  quickLogin: (userId: number, code: string) =>
    call<void>("quick_login", { userId, code }, () => previewApi.quickLogin()),

  getSettings: () =>
    call<Settings>("get_settings", undefined, () => previewApi.getSettings()),
  saveSettings: (settings: Settings) =>
    call<Settings>("save_settings", { new: settings }, () =>
      previewApi.saveSettings(settings)
    ),

  followUser: (userId: number, username: string) =>
    call<string>("follow_user", { userId, username }, () => previewApi.followUser()),
  listServers: (placeId: number, cursor: string) =>
    call<ServerPage>("list_servers", { placeId, cursor }, () =>
      previewApi.listServers()
    ),
  browseGames: (keyword: string) =>
    call<GameCard[]>("browse_games", { keyword }, () => previewApi.browseGames()),
  getUniverseId: (placeId: number) =>
    call<number>("get_universe_id", { placeId }, () => previewApi.getUniverseId()),
  getUniversePlaces: (universeId: number) =>
    call<PlaceCard[]>("get_universe_places", { universeId }, () =>
      previewApi.getUniversePlaces()
    ),
  listOutfits: (username: string) =>
    call<Outfit[]>("list_outfits", { username }, () => previewApi.listOutfits()),
  wearOutfit: (userId: number, outfitId: number) =>
    call<void>("wear_outfit", { userId, outfitId }, () => previewApi.wearOutfit()),
  getFavorites: () =>
    call<Favorite[]>("get_favorites", undefined, () => previewApi.getFavorites()),
  addFavorite: (placeId: number, name: string, jobId: string) =>
    call<Favorite[]>("add_favorite", { placeId, name, jobId }, () =>
      previewApi.addFavorite(placeId, name, jobId)
    ),
  removeFavorite: (placeId: number) =>
    call<Favorite[]>("remove_favorite", { placeId }, () =>
      previewApi.removeFavorite(placeId)
    ),

  nexusStatus: () =>
    call<NexusStatus>("nexus_status", undefined, () => previewApi.nexusStatus()),
  nexusStart: (port: number) =>
    call<void>("nexus_start", { port }, () => previewApi.nexusStart(port)),
  nexusStop: () =>
    call<void>("nexus_stop", undefined, () => previewApi.nexusStop()),
  nexusExecute: (targets: string[], script: string) =>
    call<number>("nexus_execute", { targets, script }, () =>
      previewApi.nexusExecute(targets)
    ),
  nexusTeleport: (targets: string[], placeId: number, jobId: string) =>
    call<number>("nexus_teleport", { targets, placeId, jobId }, () =>
      previewApi.nexusTeleport(targets)
    ),
  nexusCommand: (targets: string[], message: string) =>
    call<number>("nexus_command", { targets, message }, () =>
      previewApi.nexusCommand(targets)
    ),
  nexusLua: () =>
    call<string>("nexus_lua", undefined, () => previewApi.nexusLua()),

  getClientVersion: (binaryType: string, channel: string) =>
    call<ClientVersion>("get_client_version", { binaryType, channel }, () =>
      previewApi.getClientVersion()
    ),
  downloadDeployment: (
    channel: string,
    binaryType: string,
    arch: string,
    version: string,
    compress: boolean
  ) =>
    call<string>(
      "download_deployment",
      { channel, binaryType, arch, version, compress },
      () => previewApi.downloadDeployment()
    ),

  quickLoginCreate: () =>
    call<QuickLoginSession>("quick_login_create", undefined, () =>
      previewApi.quickLoginCreate()
    ),
  quickLoginPoll: (code: string, privateKey: string) =>
    call<QuickLoginPollResult>(
      "quick_login_poll",
      { code, privateKey },
      () => previewApi.quickLoginPoll()
    ),
  openAccountBrowser: (userId: number) =>
    call<void>("open_account_browser", { userId }, () =>
      previewApi.openAccountBrowser()
    ),
  openGamePicker: (userId?: number | null) =>
    call<void>("open_game_picker", { userId: userId ?? null }, () =>
      previewApi.openGamePicker()
    ),
  checkAccountsHealth: () =>
    call<AccountHealth[]>("check_accounts_health", undefined, () =>
      previewApi.checkAccountsHealth()
    ),

  listActiveClients: () =>
    call<ActiveClient[]>("list_active_clients", undefined, () =>
      previewApi.listActiveClients()
    ),
  killClient: (pid: number) =>
    call<void>("kill_client", { pid }, () => previewApi.killClient(pid)),
  arrangeClientWindows: (action: "tile" | "cascade" | "minimize_all") =>
    call<number>("arrange_client_windows", { action }, () =>
      previewApi.arrangeClientWindows()
    ),

  lookupUser: (username: string) =>
    call<UserLookup>("lookup_user", { username }, () => previewApi.lookupUser(username)),
  massAddFriend: (userIds: number[], targetUsername: string) =>
    call<MassFriendResult>(
      "mass_add_friend",
      { userIds, targetUsername },
      () => previewApi.massAddFriend(userIds)
    ),
  listFriendRequests: (userId: number) =>
    call<FriendRequestItem[]>("list_friend_requests", { userId }, () =>
      previewApi.listFriendRequests()
    ),
  acceptFriendRequest: (userId: number, requesterId: number) =>
    call<void>("accept_friend_request", { userId, requesterId }, () =>
      previewApi.acceptFriendRequest()
    ),

  weaoVersions: (kind: "current" | "future" | "past") =>
    call<WeaoVersions>("weao_versions", { kind }, () => previewApi.weaoVersions(kind)),
  weaoExploits: () =>
    call<WeaoExploit[]>("weao_exploits", undefined, () => previewApi.weaoExploits()),

  getLogs: () => call<LogEntry[]>("get_logs", undefined, () => previewApi.getLogs()),
  clearLogs: () => call<void>("clear_logs", undefined, () => previewApi.clearLogs()),
  testWebhook: (url: string) =>
    call<void>("test_webhook", { url }, () => previewApi.testWebhook()),
};
