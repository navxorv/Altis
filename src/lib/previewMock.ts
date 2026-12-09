import type {
  AccountHealth,
  AccountView,
  ActiveClient,
  ClientVersion,
  Favorite,
  FriendRequestItem,
  GameCard,
  GameInfo,
  LogEntry,
  MassFriendResult,
  NexusStatus,
  Outfit,
  PlaceCard,
  PresenceView,
  QuickLoginPollResult,
  QuickLoginSession,
  Recent,
  ServerPage,
  Settings,
  UserLookup,
  VipLink,
  WeaoExploit,
  WeaoVersions,
} from "../types";

const mockAccounts: AccountView[] = [
  {
    user_id: 104829104,
    username: "altis_main",
    display_name: "Altis",
    alias: "Main Dev",
    description: "Primary development & testing account.",
    group: "1 Main",
    last_use: "2026-12-09T07:10:00Z",
    saved_place_id: 2753915549,
    saved_job_id: "",
    auto_relaunch: true,
    order: 0,
    has_password: true,
  },
  {
    user_id: 294810234,
    username: "farm_unit_01",
    display_name: "UnitAlpha",
    alias: "AFK Farm 01",
    description: "Auto-farm node #1",
    group: "2 Farm Nodes",
    last_use: "2026-12-09T06:55:00Z",
    saved_place_id: 2753915549,
    saved_job_id: "b7a1f3d2-81c4-4f29-a8d0-112233445566",
    auto_relaunch: true,
    order: 1,
    has_password: false,
  },
  {
    user_id: 482019384,
    username: "farm_unit_02",
    display_name: "UnitBeta",
    alias: "AFK Farm 02",
    description: "",
    group: "2 Farm Nodes",
    last_use: "2026-12-08T22:14:00Z",
    saved_place_id: 155615604,
    saved_job_id: "",
    auto_relaunch: false,
    order: 2,
    has_password: true,
  },
  {
    user_id: 774102941,
    username: "trade_vault_x",
    display_name: "Vault",
    alias: "Trade Holder",
    description: "Limiteds & escrow storage",
    group: "3 Storage",
    last_use: "2026-12-07T18:30:00Z",
    saved_place_id: null,
    saved_job_id: "",
    auto_relaunch: false,
    order: 3,
    has_password: true,
  },
];

let previewSettings: Settings = {
  hide_usernames: false,
  disable_images: false,
  show_presence: true,
  presence_rate: 60,
  multi_roblox: true,
  shuffle_job_id: false,
  shuffle_lowest: false,
  close_previous: false,
  use_uwp: false,
  batch_launch_delay: 3,
  discord_webhook_url: "",
  webhook_on_relaunch: true,
  webhook_on_launch: false,
  nexus_port: 5242,
  watcher_enabled: true,
  watcher_scan_interval: 6,
  watcher_close_memory: true,
  watcher_memory_mb: 200,
  watcher_close_title: false,
  watcher_window_title: "Roblox",
  watcher_save_positions: false,
  watcher_ignore_existing: true,
  developer_mode: true,
  fps_unlock: true,
  fps_value: 240,
  web_api_enabled: false,
  web_api_port: 7963,
  theme_base: "#151516",
  theme_panel: "#1a1a1b",
  theme_main: "#ececef",
  theme_good: "#4ade80",
  theme_bad: "#ef4444",
};

let previewAccounts = [...mockAccounts];
let previewRecents: Recent[] = [
  { place_id: 2753915549, name: "Blox Fruits" },
  { place_id: 155615604, name: "Prison Life" },
  { place_id: 920587237, name: "Adopt Me!" },
];
let previewFavorites: Favorite[] = [
  { place_id: 2753915549, name: "Blox Fruits", job_id: "" },
  { place_id: 189707, name: "Natural Disaster Survival", job_id: "" },
];
let previewClients: ActiveClient[] = [
  {
    pid: 14820,
    name: "RobloxPlayerBeta.exe",
    memory_kb: 948224,
    memory_mb: 926,
    cpu_percent: 12.4,
    user_id: 104829104,
    username: "altis_main",
    window_title: "Roblox — Blox Fruits",
  },
  {
    pid: 19304,
    name: "RobloxPlayerBeta.exe",
    memory_kb: 712704,
    memory_mb: 696,
    cpu_percent: 8.1,
    user_id: 294810234,
    username: "farm_unit_01",
    window_title: "Roblox — Blox Fruits",
  },
];
let previewNexus: NexusStatus = {
  running: true,
  port: 5242,
  accounts: [
    {
      username: "altis_main",
      user_id: 104829104,
      job_id: "b7a1f3d2-81c4-4f29-a8d0-112233445566",
    },
    {
      username: "farm_unit_01",
      user_id: 294810234,
      job_id: "b7a1f3d2-81c4-4f29-a8d0-112233445566",
    },
  ],
};
let previewLogs: LogEntry[] = [
  {
    id: 1,
    timestamp: "14:42:10",
    level: "info",
    source: "launcher",
    message: "Launched altis_main into place 2753915549",
  },
  {
    id: 2,
    timestamp: "14:43:02",
    level: "info",
    source: "watcher",
    message: "Watcher heartbeat ok (2 active Roblox processes)",
  },
  {
    id: 3,
    timestamp: "14:44:18",
    level: "warn",
    source: "nexus",
    message: "Client farm_unit_01 reconnected on :5242",
  },
];

export const previewApi = {
  unlock: async () => [...previewAccounts],
  listAccounts: async () => [...previewAccounts],
  addAccount: async (cookie: string): Promise<AccountView> => {
    const next: AccountView = {
      user_id: Math.floor(100000000 + Math.random() * 800000000),
      username: `new_user_${cookie.slice(0, 4).replace(/\W/g, "x")}`,
      display_name: "New Account",
      alias: "",
      description: "",
      group: "Default",
      last_use: null,
      saved_place_id: null,
      saved_job_id: "",
      auto_relaunch: false,
      order: previewAccounts.length,
      has_password: false,
    };
    previewAccounts = [...previewAccounts, next];
    return next;
  },
  addAccountsBulk: async (cookies: string[]) => {
    const added: AccountView[] = [];
    for (const c of cookies) {
      if (c.trim()) added.push(await previewApi.addAccount(c));
    }
    return { added, failed: 0 };
  },
  openLoginWindow: async () => {},
  checkLogin: async () => null as AccountView | null,
  closeLoginWindow: async () => {},
  removeAccount: async (userId: number) => {
    previewAccounts = previewAccounts.filter((a) => a.user_id !== userId);
  },
  updateAccount: async (
    userId: number,
    fields: { alias?: string; description?: string; group?: string }
  ) => {
    previewAccounts = previewAccounts.map((a) =>
      a.user_id === userId ? { ...a, ...fields } : a
    );
    return previewAccounts.find((a) => a.user_id === userId)!;
  },
  getRobux: async (userId: number) => {
    const map: Record<number, number> = {
      104829104: 14820,
      294810234: 450,
      482019384: 120,
      774102941: 89300,
    };
    return map[userId] ?? 0;
  },
  getPresences: async (): Promise<PresenceView[]> => [
    {
      user_id: 104829104,
      presence_type: 2,
      last_location: "Blox Fruits",
      place_id: 2753915549,
    },
    {
      user_id: 294810234,
      presence_type: 2,
      last_location: "Blox Fruits",
      place_id: 2753915549,
    },
    {
      user_id: 482019384,
      presence_type: 1,
      last_location: "Website",
      place_id: null,
    },
    {
      user_id: 774102941,
      presence_type: 0,
      last_location: "",
      place_id: null,
    },
  ],
  getThumbnails: async () => [],
  getGameInfo: async (placeId: number): Promise<GameInfo> => ({
    place_id: placeId,
    universe_id: 994732206,
    name: placeId === 2753915549 ? "Blox Fruits" : `Experience #${placeId}`,
    creator: "Gamer Robot Inc",
    creator_type: "Group",
    playing: 412890,
    visits: 38400000000,
    max_players: 12,
    image_url: "",
  }),
  launchGame: async (userId: number, placeId: number) =>
    `Preview launch ${userId} -> ${placeId}`,
  revealCookie: async () => "_|WARNING:-DO-NOT-SHARE-THIS.--PREVIEW-COOKIE",
  setPassword: async () => {},
  saveLaunch: async (userId: number, placeId: number | null, jobId: string) => {
    previewAccounts = previewAccounts.map((a) =>
      a.user_id === userId
        ? { ...a, saved_place_id: placeId, saved_job_id: jobId }
        : a
    );
    return previewAccounts.find((a) => a.user_id === userId)!;
  },
  setAutoRelaunch: async (userId: number, enabled: boolean) => {
    previewAccounts = previewAccounts.map((a) =>
      a.user_id === userId ? { ...a, auto_relaunch: enabled } : a
    );
    return previewAccounts.find((a) => a.user_id === userId)!;
  },
  reorderAccounts: async (orderedIds: number[]) => {
    const orderMap = new Map(orderedIds.map((id, i) => [id, i]));
    previewAccounts = previewAccounts.map((a) => ({
      ...a,
      order: orderMap.get(a.user_id) ?? a.order,
    }));
  },
  revealPassword: async () => "preview-password-123",
  setAccountPassword: async (userId: number) => {
    previewAccounts = previewAccounts.map((a) =>
      a.user_id === userId ? { ...a, has_password: true } : a
    );
    return previewAccounts.find((a) => a.user_id === userId)!;
  },
  getRecents: async () => [...previewRecents],
  addRecent: async (placeId: number, name: string) => {
    previewRecents = [
      { place_id: placeId, name: name || `Place ${placeId}` },
      ...previewRecents.filter((r) => r.place_id !== placeId),
    ].slice(0, 12);
    return previewRecents;
  },
  parseVipLink: async (): Promise<VipLink | null> => null,
  setDisplayName: async () => {},
  setFollowPrivacy: async () => {},
  changePassword: async () => {},
  changeEmail: async () => {},
  quickLogin: async () => {},
  getSettings: async () => ({ ...previewSettings }),
  saveSettings: async (s: Settings) => {
    previewSettings = { ...s };
    return { ...previewSettings };
  },
  followUser: async () => "Followed",
  listServers: async (): Promise<ServerPage> => ({
    servers: [
      {
        id: "b7a1f3d2-81c4-4f29-a8d0-112233445566",
        playing: 9,
        maxPlayers: 12,
        ping: 42,
        fps: 59.8,
      },
      {
        id: "99f2c1a0-44d1-4b88-9021-aabbccddeeff",
        playing: 4,
        maxPlayers: 12,
        ping: 58,
        fps: 60.0,
      },
    ],
    next_cursor: "",
  }),
  browseGames: async (): Promise<GameCard[]> => [
    {
      place_id: 2753915549,
      name: "Blox Fruits",
      player_count: 412890,
      image_url: "",
    },
    {
      place_id: 920587237,
      name: "Adopt Me!",
      player_count: 148200,
      image_url: "",
    },
  ],
  getUniverseId: async () => 994732206,
  getUniversePlaces: async (): Promise<PlaceCard[]> => [
    { place_id: 2753915549, name: "First Sea" },
    { place_id: 4442272183, name: "Second Sea" },
    { place_id: 7449423635, name: "Third Sea" },
  ],
  listOutfits: async (): Promise<Outfit[]> => [],
  wearOutfit: async () => {},
  getFavorites: async () => [...previewFavorites],
  addFavorite: async (placeId: number, name: string, jobId: string) => {
    previewFavorites = [
      ...previewFavorites.filter((f) => f.place_id !== placeId),
      { place_id: placeId, name, job_id: jobId },
    ];
    return previewFavorites;
  },
  removeFavorite: async (placeId: number) => {
    previewFavorites = previewFavorites.filter((f) => f.place_id !== placeId);
    return previewFavorites;
  },
  nexusStatus: async () => ({ ...previewNexus }),
  nexusStart: async (port: number) => {
    previewNexus = { ...previewNexus, running: true, port };
  },
  nexusStop: async () => {
    previewNexus = { ...previewNexus, running: false };
  },
  nexusExecute: async (targets: string[]) =>
    targets.length || previewNexus.accounts.length,
  nexusTeleport: async (targets: string[]) =>
    targets.length || previewNexus.accounts.length,
  nexusCommand: async (targets: string[]) =>
    targets.length || previewNexus.accounts.length,
  nexusLua: async () =>
    `-- Nexus WebSocket Client\nlocal ws = WebSocket.connect("ws://127.0.0.1:5242")\n`,
  getClientVersion: async (): Promise<ClientVersion> => ({
    version: "0.654.0.6540472",
    client_version_upload: "version-8f42a9d1c2e34b10",
    bootstrapper_version: "1, 6, 0, 6540472",
  }),
  downloadDeployment: async () => "C:\\Users\\Downloads\\RobloxDeployment.zip",
  quickLoginCreate: async (): Promise<QuickLoginSession> => ({
    code: "X7K9M2",
    private_key: "preview-key",
    expiration_time: "2026-12-09T15:00:00Z",
    image_url: "",
  }),
  quickLoginPoll: async (): Promise<QuickLoginPollResult> => ({
    status: "Wait",
    account: null,
  }),
  openAccountBrowser: async () => {},
  openGamePicker: async () => {},
  checkAccountsHealth: async (): Promise<AccountHealth[]> =>
    previewAccounts.map((a, i) => ({
      user_id: a.user_id,
      valid: i !== 3,
      is_banned: false,
      created: "2020-05-12",
      error: i === 3 ? "Cookie expired" : "",
    })),
  listActiveClients: async () => [...previewClients],
  killClient: async (pid: number) => {
    previewClients = previewClients.filter((c) => c.pid !== pid);
  },
  arrangeClientWindows: async () => previewClients.length,
  lookupUser: async (username: string): Promise<UserLookup> => ({
    id: 123456,
    name: username,
    displayName: username,
  }),
  massAddFriend: async (userIds: number[]): Promise<MassFriendResult> => ({
    sent: userIds.length,
    failed: [],
  }),
  listFriendRequests: async (): Promise<FriendRequestItem[]> => [],
  acceptFriendRequest: async () => {},
  weaoVersions: async (
    kind: "current" | "future" | "past"
  ): Promise<WeaoVersions> => ({
    Windows:
      kind === "current"
        ? "version-8f42a9d1c2e34b10"
        : kind === "future"
        ? "version-9a11c3e4f5014d22"
        : "version-7c01b2d3e4f54a19",
    WindowsDate: "2026-12-08",
    WindowsResponse: {
      version: "0.654.0.6540472",
      clientVersionUpload: "version-8f42a9d1c2e34b10",
    },
    Mac: "version-5b20d4a8e19c4f01",
    MacDate: "2026-12-08",
    MacResponse: {
      version: "0.654.0.6540472",
      clientVersionUpload: "version-5b20d4a8e19c4f01",
    },
    Android: "2.654.472",
    AndroidDate: "2026-12-07",
    iOS: "2.654.472",
    iOSDate: "2026-12-07",
  }),
  weaoExploits: async (): Promise<WeaoExploit[]> => [
    {
      title: "AWP.GG",
      version: "1.4.2",
      updatedDate: "12/08/2026",
      updateStatus: true,
      detected: false,
      free: false,
      cost: "$7/wk",
      platform: "Windows",
      extype: "wexecutor",
      rbxversion: "version-8f42a9d1c2e34b10",
      suncPercentage: 99,
      uncPercentage: 100,
      websitelink: "https://example.com",
      discordlink: "https://example.com",
      purchaselink: "",
      decompiler: true,
      multiInject: true,
      hasIssues: false,
      beta: false,
      slug: null,
    },
    {
      title: "Wave",
      version: "2.1.0",
      updatedDate: "12/08/2026",
      updateStatus: true,
      detected: false,
      free: false,
      cost: "$7.50/wk",
      platform: "Windows",
      extype: "wexecutor",
      rbxversion: "version-8f42a9d1c2e34b10",
      suncPercentage: 96,
      uncPercentage: 98,
      websitelink: "https://example.com",
      discordlink: "https://example.com",
      purchaselink: "",
      decompiler: true,
      multiInject: true,
      hasIssues: false,
      beta: false,
      slug: null,
    },
  ],
  getLogs: async () => [...previewLogs],
  clearLogs: async () => {
    previewLogs = [];
  },
  testWebhook: async () => {},
};
