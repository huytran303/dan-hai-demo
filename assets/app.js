/*
 * Shared runtime of the demo: shell, demo role, data store, domain helpers, formatting, UI
 * helpers, and the custom select component. Exposes one global, `App`. Loaded as a classic
 * script after data.js and before the page script.
 */
(function () {
  "use strict";

  var STORE_KEY = "danhai-demo-data-v2";
  var ROLE_KEY = "danhai-demo-role";
  var USER_KEY = "danhai-demo-user";
  var TODAY = "2027-03-17";
  var DUE_SOON_DAYS = 3;
  var DAY_MS = 86400000;

  /* ------------------------------------------------------------------ */
  /* Icons: Lucide path data (ISC license), 24x24, stroke currentColor.  */
  /* ------------------------------------------------------------------ */
  var ICONS = {
    "layout-dashboard":
      '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
    calendar:
      '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
    "calendar-plus":
      '<path d="M8 2v4"/><path d="M16 2v4"/><path d="M21 13V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h8"/><path d="M3 10h18"/><path d="M16 19h6"/><path d="M19 16v6"/>',
    "file-text":
      '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
    file: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/>',
    "file-spreadsheet":
      '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M8 13h2"/><path d="M14 13h2"/><path d="M8 17h2"/><path d="M14 17h2"/>',
    "file-check":
      '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="m9 15 2 2 4-4"/>',
    "list-checks":
      '<path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8"/><path d="M13 12h8"/><path d="M13 18h8"/>',
    "book-open":
      '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
    inbox:
      '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
    "chart-column":
      '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
    users:
      '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    "building-2":
      '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/><path d="M10 6h4"/><path d="M10 10h4"/><path d="M10 14h4"/><path d="M10 18h4"/>',
    settings:
      '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
    "circle-alert":
      '<circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>',
    "triangle-alert":
      '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    hourglass:
      '<path d="M5 22h14"/><path d="M5 2h14"/><path d="M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22"/><path d="M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2"/>',
    "loader-circle": '<path d="M21 12a9 9 0 1 1-6.219-8.56"/>',
    "circle-check": '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    "check-check": '<path d="M18 6 7 17l-5-5"/><path d="m22 10-7.5 7.5L13 16"/>',
    infinity:
      '<path d="M12 12c-2-2.67-4-4-6-4a4 4 0 1 0 0 8c2 0 4-1.33 6-4Zm0 0c2 2.67 4 4 6 4a4 4 0 0 0 0-8c-2 0-4 1.33-6 4Z"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    pencil:
      '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',
    "trash-2":
      '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    filter: '<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>',
    download:
      '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
    upload:
      '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>',
    printer:
      '<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect width="12" height="8" x="6" y="14"/>',
    paperclip:
      '<path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    "chevron-down": '<path d="m6 9 6 6 6-6"/>',
    "chevron-up": '<path d="m18 15-6-6-6 6"/>',
    "chevron-left": '<path d="m15 18-6-6 6-6"/>',
    "chevron-right": '<path d="m9 18 6-6-6-6"/>',
    "arrow-left": '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
    menu: '<line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/>',
    "log-out":
      '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>',
    "log-in":
      '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" x2="3" y1="12" y2="12"/>',
    "rotate-ccw":
      '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    repeat:
      '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    history:
      '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
    sparkles:
      '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/><path d="M4 17v2"/><path d="M5 18H3"/>',
    lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    "lock-open":
      '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>',
    "key-round":
      '<path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z"/><circle cx="16.5" cy="7.5" r=".5" fill="currentColor"/>',
    eye: '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
    forward: '<polyline points="15 17 20 12 15 7"/><path d="M4 18v-2a4 4 0 0 1 4-4h12"/>',
    "message-square": '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    send: '<path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/><path d="m21.854 2.147-10.94 10.939"/>',
    "maximize-2":
      '<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" x2="14" y1="3" y2="10"/><line x1="3" x2="10" y1="21" y2="14"/>',
    copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    "map-pin":
      '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    image:
      '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
    // Búa liềm trên cờ Đảng Cộng sản Việt Nam (Wikimedia Commons, phạm vi công cộng), hình đặc.
    emblem: '<path stroke="none" d="M5.55 14.86L5.69 15.02L5.83 15.17L5.98 15.32L6.12 15.46L6.27 15.60L6.43 15.74L6.58 15.88L6.74 16.01L6.90 16.14L7.06 16.26L7.23 16.39L7.40 16.51L7.57 16.62L7.74 16.74L7.92 16.85L8.09 16.95L8.27 17.06L8.45 17.16L8.64 17.25L8.82 17.35L9.01 17.43L9.20 17.52L9.39 17.60L9.58 17.68L9.77 17.75L9.96 17.82L10.16 17.89L10.36 17.95L10.55 18.01L10.75 18.06L10.95 18.11L11.15 18.16L11.36 18.20L11.56 18.24L11.76 18.27L11.97 18.30L12.17 18.33L12.38 18.35L12.58 18.36L12.79 18.37L13.00 18.38L13.20 18.38L13.41 18.37L13.62 18.36L13.82 18.35L14.03 18.33L14.23 18.30L14.44 18.27L14.64 18.23L14.84 18.19L15.04 18.14L15.24 18.09L15.44 18.03L15.64 17.96L15.83 17.89L16.02 17.81L16.21 17.73L16.40 17.64L16.58 17.55L16.76 17.45L16.94 17.34L17.11 17.23L17.28 17.11L17.45 16.99L17.61 16.86L17.77 16.73L17.92 16.59L18.07 16.44L18.21 16.29L18.35 16.14L18.48 15.98L18.60 15.81L18.72 15.65L18.83 15.47L18.94 15.30L19.04 15.12L19.14 14.93L19.23 14.75L19.31 14.56L19.39 14.37L19.46 14.17L19.53 13.98L19.59 13.78L19.64 13.58L19.69 13.38L19.73 13.18L19.77 12.98L19.80 12.77L19.83 12.57L19.85 12.36L19.86 12.16L19.87 11.95L19.87 11.74L19.87 11.54L19.86 11.33L19.85 11.12L19.83 10.92L19.81 10.71L19.78 10.51L19.75 10.30L19.72 10.10L19.68 9.90L19.63 9.70L19.58 9.50L19.53 9.30L19.47 9.10L19.41 8.90L19.35 8.70L19.28 8.51L19.21 8.32L19.13 8.12L19.05 7.93L18.97 7.74L18.89 7.55L18.80 7.37L18.71 7.18L18.61 7.00L18.51 6.82L18.41 6.64L18.31 6.46L18.20 6.28L18.09 6.11L17.97 5.94L17.86 5.77L17.74 5.60L17.62 5.43L17.49 5.27L17.36 5.11L17.23 4.95L17.10 4.79L16.96 4.63L16.82 4.48L16.68 4.33L16.54 4.18L16.39 4.03L16.24 3.89L16.09 3.75L15.94 3.61L15.78 3.48L15.63 3.34L15.47 3.21L15.30 3.09L15.14 2.96L14.97 2.84L14.80 2.72L14.63 2.61L14.46 2.50L14.28 2.39L14.13 2.29L14.34 2.31L14.54 2.33L14.75 2.36L14.95 2.39L15.15 2.43L15.36 2.47L15.56 2.52L15.76 2.57L15.96 2.62L16.15 2.68L16.35 2.74L16.55 2.81L16.74 2.88L16.93 2.96L17.12 3.03L17.31 3.12L17.50 3.20L17.69 3.30L17.87 3.39L18.05 3.49L18.23 3.59L18.41 3.70L18.58 3.81L18.76 3.92L18.92 4.04L19.09 4.16L19.26 4.28L19.42 4.41L19.58 4.54L19.73 4.68L19.89 4.82L20.04 4.96L20.19 5.10L20.33 5.25L20.47 5.40L20.61 5.55L20.74 5.71L20.88 5.87L21.00 6.03L21.13 6.20L21.25 6.36L21.37 6.53L21.48 6.71L21.59 6.88L21.70 7.06L21.80 7.24L21.90 7.42L21.99 7.60L22.09 7.79L22.17 7.97L22.26 8.16L22.34 8.35L22.41 8.54L22.48 8.74L22.55 8.93L22.61 9.13L22.67 9.33L22.72 9.53L22.77 9.73L22.82 9.93L22.86 10.13L22.90 10.34L22.93 10.54L22.96 10.74L22.98 10.95L23.00 11.16L23.02 11.36L23.03 11.57L23.03 11.77L23.04 11.98L23.03 12.19L23.03 12.39L23.02 12.60L23.00 12.81L22.98 13.01L22.96 13.22L22.93 13.42L22.90 13.62L22.86 13.83L22.82 14.03L22.77 14.23L22.73 14.43L22.67 14.63L22.61 14.83L22.55 15.03L22.48 15.22L22.41 15.42L22.34 15.61L22.26 15.80L22.17 15.99L22.09 16.17L22.00 16.36L21.90 16.54L21.80 16.72L21.70 16.90L21.59 17.08L21.48 17.26L21.37 17.43L21.25 17.60L21.13 17.77L21.01 17.93L20.88 18.09L20.75 18.25L20.61 18.41L20.48 18.56L20.33 18.71L20.19 18.86L20.04 19.01L19.89 19.15L19.74 19.28L19.58 19.42L19.42 19.55L19.26 19.68L19.09 19.80L18.93 19.92L18.76 20.04L18.58 20.15L18.41 20.26L18.23 20.37L18.05 20.47L17.87 20.57L17.69 20.66L17.50 20.75L17.31 20.84L17.12 20.92L16.93 21.00L16.74 21.08L16.55 21.15L16.35 21.21L16.15 21.28L15.96 21.34L15.76 21.39L15.56 21.44L15.36 21.49L15.15 21.53L14.95 21.57L14.75 21.60L14.54 21.63L14.34 21.65L14.13 21.68L13.93 21.69L13.72 21.70L13.51 21.71L13.31 21.71L13.10 21.71L12.89 21.70L12.69 21.69L12.48 21.68L12.28 21.66L12.07 21.63L11.87 21.60L11.66 21.57L11.46 21.53L11.26 21.49L11.06 21.44L10.86 21.39L10.66 21.34L10.46 21.28L10.26 21.21L10.07 21.15L9.87 21.07L9.68 21.00L9.49 20.92L9.30 20.84L9.12 20.75L8.93 20.66L8.75 20.56L8.56 20.47L8.39 20.36L8.21 20.26L8.03 20.15L7.86 20.03L7.69 19.92L7.52 19.80L7.36 19.67L7.19 19.55L7.04 19.41L6.88 19.28L6.72 19.14L6.57 19.00L6.43 18.86L6.28 18.71L6.14 18.56L6.00 18.44L5.85 18.58L5.71 18.73L5.56 18.88L5.42 19.02L5.27 19.17L5.12 19.31L4.98 19.46L4.83 19.61L4.69 19.75L4.54 19.90L4.39 20.04L4.25 20.19L4.10 20.34L3.96 20.48L3.81 20.63L3.66 20.77L3.52 20.92L3.37 21.07L3.23 21.21L3.08 21.36L2.93 21.50L2.79 21.43L2.64 21.29L2.50 21.14L2.35 21.00L2.20 20.85L2.06 20.70L1.91 20.56L1.77 20.41L1.62 20.27L1.47 20.12L1.33 19.97L1.18 19.83L1.03 19.68L0.89 19.54L1.03 19.39L1.17 19.24L1.32 19.10L1.46 18.95L1.61 18.81L1.76 18.66L1.90 18.51L2.05 18.37L2.19 18.22L2.34 18.08L2.49 17.93L2.63 17.78L2.78 17.64L2.92 17.49L3.07 17.35L3.22 17.20L3.36 17.05L3.51 16.91L3.65 16.76L3.80 16.62L3.95 16.47L4.09 16.32L4.24 16.18L4.38 16.03L4.53 15.89L4.68 15.74L4.82 15.59L4.97 15.45L5.11 15.30L5.26 15.16L5.41 15.01L5.55 14.86ZM14.93 6.20L14.84 6.30L14.74 6.39L14.64 6.49L14.55 6.59L14.45 6.69L14.35 6.78L14.25 6.88L14.16 6.98L14.06 7.07L13.96 7.17L13.86 7.27L13.77 7.37L13.67 7.46L13.57 7.56L13.47 7.66L13.38 7.76L13.28 7.85L13.18 7.95L13.09 8.05L12.99 8.15L12.89 8.24L12.79 8.34L12.70 8.44L12.60 8.53L12.67 8.63L12.77 8.73L12.86 8.83L12.96 8.92L13.06 9.02L13.16 9.12L13.25 9.22L13.35 9.31L13.45 9.41L13.54 9.51L13.64 9.60L13.74 9.70L13.84 9.80L13.93 9.90L14.03 9.99L14.13 10.09L14.23 10.19L14.32 10.29L14.42 10.38L14.52 10.48L14.62 10.58L14.71 10.68L14.81 10.77L14.91 10.87L15.00 10.97L15.10 11.06L15.20 11.16L15.30 11.26L15.39 11.36L15.49 11.45L15.59 11.55L15.69 11.65L15.78 11.75L15.88 11.84L15.98 11.94L16.08 12.04L16.17 12.13L16.27 12.23L16.37 12.33L16.46 12.43L16.56 12.52L16.66 12.62L16.76 12.72L16.85 12.82L16.95 12.91L17.05 13.01L17.15 13.11L17.24 13.21L17.34 13.30L17.44 13.40L17.53 13.50L17.63 13.59L17.73 13.69L17.83 13.79L17.92 13.89L18.02 13.98L18.12 14.08L18.22 14.18L18.31 14.28L18.41 14.37L18.51 14.47L18.61 14.57L18.70 14.67L18.80 14.76L18.90 14.86L18.99 14.96L19.09 15.05L19.19 15.15L19.29 15.25L19.38 15.35L19.48 15.44L19.58 15.54L19.68 15.64L19.77 15.74L19.87 15.83L19.97 15.93L20.06 16.03L20.16 16.12L20.26 16.22L20.36 16.32L20.45 16.42L20.55 16.51L20.65 16.61L20.75 16.71L20.84 16.81L20.94 16.90L21.04 17.00L21.14 17.10L21.23 17.20L21.33 17.29L21.43 17.39L21.52 17.49L21.62 17.58L21.72 17.68L21.82 17.78L21.91 17.88L22.01 17.97L22.11 18.07L22.21 18.17L22.30 18.27L22.40 18.36L22.50 18.46L22.60 18.56L22.69 18.65L22.79 18.75L22.89 18.85L22.98 18.95L23.08 19.04L23.11 19.14L23.01 19.24L22.92 19.34L22.82 19.43L22.72 19.53L22.63 19.63L22.53 19.73L22.43 19.83L22.34 19.92L22.24 20.02L22.14 20.12L22.05 20.22L21.95 20.32L21.85 20.41L21.76 20.51L21.66 20.61L21.56 20.71L21.46 20.80L21.37 20.90L21.27 21.00L21.17 21.10L21.08 21.20L20.98 21.29L20.88 21.39L20.79 21.49L20.69 21.45L20.59 21.35L20.50 21.25L20.40 21.16L20.30 21.06L20.20 20.96L20.11 20.86L20.01 20.77L19.91 20.67L19.81 20.57L19.72 20.47L19.62 20.38L19.52 20.28L19.42 20.18L19.33 20.09L19.23 19.99L19.13 19.89L19.04 19.79L18.94 19.70L18.84 19.60L18.74 19.50L18.65 19.40L18.55 19.31L18.45 19.21L18.35 19.11L18.26 19.02L18.16 18.92L18.06 18.82L17.97 18.72L17.87 18.63L17.77 18.53L17.67 18.43L17.58 18.33L17.48 18.24L17.38 18.14L17.28 18.04L17.19 17.94L17.09 17.85L16.99 17.75L16.89 17.65L16.80 17.56L16.70 17.46L16.60 17.36L16.51 17.26L16.41 17.17L16.31 17.07L16.21 16.97L16.12 16.87L16.02 16.78L15.92 16.68L15.82 16.58L15.73 16.48L15.63 16.39L15.53 16.29L15.44 16.19L15.34 16.10L15.24 16.00L15.14 15.90L15.05 15.80L14.95 15.71L14.85 15.61L14.75 15.51L14.66 15.41L14.56 15.32L14.46 15.22L14.36 15.12L14.27 15.03L14.17 14.93L14.07 14.83L13.98 14.73L13.88 14.64L13.78 14.54L13.68 14.44L13.59 14.34L13.49 14.25L13.39 14.15L13.29 14.05L13.20 13.95L13.10 13.86L13.00 13.76L12.91 13.66L12.81 13.57L12.71 13.47L12.61 13.37L12.52 13.27L12.42 13.18L12.32 13.08L12.22 12.98L12.13 12.88L12.03 12.79L11.93 12.69L11.83 12.59L11.74 12.50L11.64 12.40L11.54 12.30L11.45 12.20L11.35 12.11L11.25 12.01L11.15 11.91L11.06 11.81L10.96 11.72L10.86 11.62L10.76 11.52L10.67 11.42L10.57 11.33L10.47 11.23L10.37 11.13L10.28 11.04L10.18 10.95L10.08 11.05L9.99 11.15L9.89 11.25L9.79 11.34L9.69 11.44L9.60 11.54L9.50 11.63L9.40 11.73L9.30 11.83L9.21 11.93L9.11 12.02L9.01 12.12L8.92 12.22L8.82 12.32L8.72 12.41L8.62 12.51L8.53 12.61L8.43 12.71L8.33 12.80L8.23 12.70L8.14 12.60L8.04 12.51L7.94 12.41L7.84 12.31L7.75 12.22L7.65 12.12L7.55 12.02L7.46 11.92L7.36 11.83L7.26 11.73L7.16 11.63L7.07 11.53L6.97 11.44L6.87 11.34L6.77 11.24L6.68 11.14L6.58 11.05L6.48 10.95L6.39 10.85L6.29 10.76L6.19 10.66L6.09 10.56L6.00 10.46L5.90 10.37L5.80 10.27L5.70 10.17L5.61 10.07L5.67 9.98L5.77 9.88L5.87 9.78L5.97 9.69L6.06 9.59L6.16 9.49L6.26 9.39L6.35 9.30L6.45 9.20L6.55 9.10L6.65 9.00L6.74 8.91L6.84 8.81L6.94 8.71L7.04 8.61L7.13 8.52L7.23 8.42L7.33 8.32L7.42 8.23L7.52 8.13L7.62 8.03L7.72 7.93L7.81 7.84L7.91 7.74L8.01 7.64L8.11 7.54L8.20 7.45L8.30 7.35L8.40 7.25L8.50 7.16L8.59 7.06L8.69 6.96L8.79 6.86L8.88 6.77L8.98 6.67L9.08 6.57L9.18 6.47L9.27 6.38L9.37 6.28L9.47 6.18L9.57 6.08L9.66 5.99L9.76 5.89L9.86 5.79L9.95 5.70L10.05 5.60L10.15 5.50L10.26 5.44L10.40 5.45L10.53 5.46L10.67 5.46L10.81 5.47L10.95 5.46L11.08 5.46L11.22 5.45L11.36 5.44L11.50 5.43L11.63 5.41L11.77 5.39L11.90 5.36L12.04 5.34L12.17 5.30L12.31 5.27L12.44 5.23L12.57 5.19L12.70 5.15L12.83 5.11L12.96 5.06L13.09 5.00L13.21 4.95L13.34 4.89L13.46 4.83L13.57 4.84L13.67 4.93L13.77 5.03L13.86 5.13L13.96 5.23L14.06 5.32L14.16 5.42L14.25 5.52L14.35 5.62L14.45 5.71L14.55 5.81L14.64 5.91L14.74 6.00L14.84 6.10L14.93 6.20Z"/>',
  };

  // Filled status icons copied from the app (Phosphor Icons "fill", MIT), 256x256 frame.
  var STATUS_ICONS = {
    "st-overdue": "M61.66,37.66l-32,32A8,8,0,0,1,18.34,58.34l32-32A8,8,0,0,1,61.66,37.66Zm176,20.68-32-32a8,8,0,0,0-11.32,11.32l32,32a8,8,0,0,0,11.32-11.32ZM224,136a96,96,0,1,1-96-96A96.11,96.11,0,0,1,224,136Zm-32,0a8,8,0,0,0-8-8H136V80a8,8,0,0,0-16,0v56a8,8,0,0,0,8,8h56A8,8,0,0,0,192,136Z",
    "st-dueToday": "M224,71.1a8,8,0,0,1-10.78-3.42,94.13,94.13,0,0,0-33.46-36.91,8,8,0,1,1,8.54-13.54,111.46,111.46,0,0,1,39.12,43.09A8,8,0,0,1,224,71.1ZM35.71,72a8,8,0,0,0,7.1-4.32A94.13,94.13,0,0,1,76.27,30.77a8,8,0,1,0-8.54-13.54A111.46,111.46,0,0,0,28.61,60.32,8,8,0,0,0,35.71,72Zm186.1,103.94A16,16,0,0,1,208,200H167.2a40,40,0,0,1-78.4,0H48a16,16,0,0,1-13.79-24.06C43.22,160.39,48,138.28,48,112a80,80,0,0,1,160,0C208,138.27,212.78,160.38,221.81,175.94ZM150.62,200H105.38a24,24,0,0,0,45.24,0Z",
    "st-dueSoon": "M200,75.64V40a16,16,0,0,0-16-16H72A16,16,0,0,0,56,40V76a16.07,16.07,0,0,0,6.4,12.8L114.67,128,62.4,167.2A16.07,16.07,0,0,0,56,180v36a16,16,0,0,0,16,16H184a16,16,0,0,0,16-16V180.36a16.09,16.09,0,0,0-6.35-12.77L141.27,128l52.38-39.59A16.09,16.09,0,0,0,200,75.64ZM184,180.36V216H72V180l48-36v24a8,8,0,0,0,16,0V144.08Zm0-104.72L178.23,80H77.33L72,76V40H184Z",
    "st-inProgress": "M128,24A104,104,0,1,0,232,128,104.13,104.13,0,0,0,128,24ZM84,140a12,12,0,1,1,12-12A12,12,0,0,1,84,140Zm44,0a12,12,0,1,1,12-12A12,12,0,0,1,128,140Zm44,0a12,12,0,1,1,12-12A12,12,0,0,1,172,140Z",
    "st-done": "M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm45.66,85.66-56,56a8,8,0,0,1-11.32,0l-24-24a8,8,0,0,1,11.32-11.32L112,148.69l50.34-50.35a8,8,0,0,1,11.32,11.32Z",
    "st-doneLate": "M208,96a12,12,0,1,1,12,12A12,12,0,0,1,208,96ZM196,72a12,12,0,1,0-12-12A12,12,0,0,0,196,72Zm28.66,56a8,8,0,0,0-8.63,7.31A88.12,88.12,0,1,1,120.66,40,8,8,0,0,0,119.34,24,104.12,104.12,0,1,0,232,136.66,8,8,0,0,0,224.66,128ZM128,56a72,72,0,1,1-72,72A72.08,72.08,0,0,1,128,56Zm-8,72a8,8,0,0,0,8,8h48a8,8,0,0,0,0-16H136V80a8,8,0,0,0-16,0Zm40-80a12,12,0,1,0-12-12A12,12,0,0,0,160,48Z",
    "st-noDeadline": "M224,48V187.57a4,4,0,0,1-7,2.7L116.8,80H208V48H184v8a8,8,0,0,1-8.52,8A8.18,8.18,0,0,1,168,55.73V48H87.71l-8.46-9.31a4,4,0,0,1,3-6.69H168V24a8,8,0,0,1,8.52-8A8.18,8.18,0,0,1,184,24.27V32h24A16,16,0,0,1,224,48ZM213.92,210.62A8,8,0,0,1,208,224H48a16,16,0,0,1-16-16V48A16,16,0,0,1,48,32a8,8,0,0,1,5.93,2.62ZM73.55,80,48,51.89V80Z",
  };

  /**
   * Trả về chuỗi SVG của một biểu tượng Lucide để chèn vào markup.
   *
   * Vì sao: biểu tượng nhúng trực tiếp (không tải từ CDN) để trang mở được từ `file://` khi
   * không có mạng; màu theo `currentColor` nên không cần giá trị màu nào ngoài token.
   *
   * Tên không có trong bộ → trả về chuỗi rỗng, không làm vỡ giao diện.
   *
   * @param name - Tên biểu tượng Lucide, ví dụ `calendar`.
   * @param opts - `label`: nhãn cho trình đọc màn hình (bỏ trống → biểu tượng trang trí,
   *   `aria-hidden`); `className`: lớp CSS thêm vào sau `icon`.
   */
  function icon(name, opts) {
    var filled = STATUS_ICONS[name];
    var body = ICONS[name];
    if (!body && !filled) return "";
    opts = opts || {};
    if (filled) {
      return (
        '<svg class="icon' +
        (opts.className ? " " + opts.className : "") +
        '" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true" focusable="false"><path d="' +
        filled +
        '"/></svg>'
      );
    }
    var cls = "icon" + (opts.className ? " " + opts.className : "");
    var a11y = opts.label
      ? ' role="img" aria-label="' + esc(opts.label) + '"'
      : ' aria-hidden="true" focusable="false"';
    var fill = name === "emblem" ? "currentColor" : "none";
    return (
      '<svg class="' +
      cls +
      '" viewBox="0 0 24 24" fill="' +
      fill +
      '" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"' +
      a11y +
      ">" +
      body +
      "</svg>"
    );
  }

  /* ------------------------------------------------------------------ */
  /* Formatting                                                          */
  /* ------------------------------------------------------------------ */

  /**
   * Thoát các ký tự đặc biệt HTML; mọi trang phải gọi hàm này khi chèn dữ liệu vào markup.
   *
   * `null` hoặc `undefined` → chuỗi rỗng.
   */
  function esc(value) {
    if (value === null || value === undefined) return "";
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /**
   * Định dạng ngày `yyyy-MM-dd` (hoặc có phần giờ) thành `dd/MM/yyyy`.
   *
   * Vì sao: cắt chuỗi thay vì dùng `Date` để không bao giờ lệch ngày theo múi giờ trình duyệt.
   *
   * Giá trị rỗng → chuỗi rỗng.
   */
  function fmtDate(value) {
    if (!value) return "";
    return value.slice(8, 10) + "/" + value.slice(5, 7) + "/" + value.slice(0, 4);
  }

  /**
   * Định dạng mốc `yyyy-MM-ddTHH:mm` thành `dd/MM/yyyy HH:mm`.
   *
   * Không có phần giờ → chỉ trả về ngày.
   */
  function fmtDateTime(value) {
    if (!value) return "";
    var time = value.slice(11, 16);
    return fmtDate(value) + (time ? " " + time : "");
  }

  var WEEKDAYS = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];

  /** Trả về tên thứ trong tuần bằng tiếng Việt của một ngày `yyyy-MM-dd`, ví dụ "Thứ Tư". */
  function weekday(value) {
    return WEEKDAYS[new Date(Date.parse(value.slice(0, 10))).getUTCDay()];
  }

  /** Trả về "Thứ Tư, 17/03/2027" cho một ngày `yyyy-MM-dd`. */
  function fmtDay(value) {
    return weekday(value) + ", " + fmtDate(value);
  }

  /* ------------------------------------------------------------------ */
  /* Dates                                                               */
  /* ------------------------------------------------------------------ */

  /**
   * Trả về số ngày lịch từ `from` đến `to` (âm nếu `to` đứng trước `from`).
   *
   * Vì sao: chuỗi `yyyy-MM-dd` được `Date.parse` hiểu là UTC nửa đêm, nên phép trừ luôn ra
   * số nguyên ngày, không lệch vì múi giờ.
   */
  function diffDays(from, to) {
    return Math.round((Date.parse(to.slice(0, 10)) - Date.parse(from.slice(0, 10))) / DAY_MS);
  }

  /** Cộng `days` ngày lịch (có thể âm) vào một ngày, trả về `yyyy-MM-dd`. */
  function addDays(value, days) {
    return new Date(Date.parse(value.slice(0, 10)) + days * DAY_MS).toISOString().slice(0, 10);
  }

  /**
   * Cộng `months` tháng vào một ngày, trả về `yyyy-MM-dd`.
   *
   * Ngày 31 sang tháng ít ngày hơn → lùi về ngày cuối tháng (31/01 + 1 tháng = 28/02).
   */
  function addMonths(value, months) {
    var y = Number(value.slice(0, 4));
    var m = Number(value.slice(5, 7)) - 1 + months;
    var d = Number(value.slice(8, 10));
    var last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    return new Date(Date.UTC(y, m, Math.min(d, last))).toISOString().slice(0, 10);
  }

  /** Trả về ngày thứ Hai của tuần chứa ngày đã cho, dạng `yyyy-MM-dd`. */
  function weekStart(value) {
    var day = new Date(Date.parse(value.slice(0, 10))).getUTCDay();
    return addDays(value, day === 0 ? -6 : 1 - day);
  }

  /**
   * Kiểm tra một ngày có phải ngày làm việc: thứ Hai đến thứ Sáu và không nằm trong danh sách
   * ngày nghỉ lễ quản trị viên đã nhập (đọc từ kho dữ liệu hiện tại).
   */
  function isWorkingDay(value) {
    var day = new Date(Date.parse(value)).getUTCDay();
    if (day === 0 || day === 6) return false;
    return !getData().settings.holidays.some(function (h) {
      return h.date === value;
    });
  }

  /**
   * Cộng `days` ngày làm việc vào ngày bắt đầu (không tính chính ngày bắt đầu).
   *
   * `days` ≤ 0 → trả về chính ngày bắt đầu.
   */
  function addWorkingDays(start, days) {
    var value = start;
    var left = days;
    while (left > 0) {
      value = addDays(value, 1);
      if (isWorkingDay(value)) left -= 1;
    }
    return value;
  }

  /**
   * Tính hạn giải quyết đơn thư từ bảng số ngày làm việc theo loại đơn và danh sách ngày nghỉ.
   *
   * Vì sao: luật không cố định trong code; quản trị viên sửa bảng này ở màn hình cấu hình.
   *
   * @param type - `complaint` | `denunciation` | `recommendation` | `feedback`.
   * @param receivedDate - Ngày tiếp nhận `yyyy-MM-dd`.
   * @returns `{ workingDays, deadline }`; loại không có trong bảng → `workingDays` 0 và hạn là
   *   chính ngày tiếp nhận.
   */
  function petitionDeadline(type, receivedDate) {
    var rule = getData().settings.petitionRules.filter(function (r) {
      return r.type === type;
    })[0];
    var workingDays = rule ? Number(rule.workingDays) : 0;
    return { workingDays: workingDays, deadline: addWorkingDays(receivedDate, workingDays) };
  }

  /**
   * Trả về mốc thời gian hiện tại theo ngày demo, dạng `yyyy-MM-ddTHH:mm`.
   *
   * Vì sao: ngày luôn là ngày demo cố định để trạng thái không trôi; giờ lấy theo đồng hồ thật
   * để các lần nhập liên tiếp vẫn có thứ tự.
   */
  function nowStamp() {
    var d = new Date();
    return (
      TODAY +
      "T" +
      String(d.getHours()).padStart(2, "0") +
      ":" +
      String(d.getMinutes()).padStart(2, "0")
    );
  }

  /* ------------------------------------------------------------------ */
  /* Labels and statuses                                                  */
  /* ------------------------------------------------------------------ */
  var LABELS = {
    docType: {
      plan: "Kế hoạch",
      directive: "Chỉ thị",
      resolution: "Nghị quyết",
      officialLetter: "Công văn",
      conclusionNotice: "Thông báo kết luận",
      other: "Khác",
    },
    direction: { incoming: "Văn bản đến", issued: "Văn bản đi" },
    petitionType: {
      complaint: "Khiếu nại",
      denunciation: "Tố cáo",
      recommendation: "Kiến nghị",
      feedback: "Phản ánh",
    },
    petitionAction: {
      receive: "Tiếp nhận",
      forward: "Chuyển xử lý",
      extend: "Gia hạn",
      duplicate: "Đánh dấu trùng",
      close: "Đóng hồ sơ",
      note: "Ghi chú",
    },
    role: { admin: "Quản trị viên", office: "Văn phòng Đảng ủy", standing: "Thường trực Đảng ủy" },
    unitKind: { partyCell: "Chi bộ", board: "Ban", massOrg: "Đoàn thể", other: "Khác" },
    recurrence: { monthly: "Hằng tháng", quarterly: "Hằng quý" },
    deliverableKind: {
      report: "Báo cáo",
      issuedDocument: "Văn bản đã ban hành",
      images: "Hình ảnh",
    },
    confidence: { high: "Tin cậy cao", medium: "Cần xem lại", low: "Cần kiểm tra kỹ" },
    extensionStatus: { pending: "Chờ duyệt", approved: "Đã duyệt", rejected: "Không duyệt" },
    programAction: { add: "Bổ sung", edit: "Điều chỉnh", remove: "Bỏ mục" },
  };

  var STATUSES = [
    { key: "overdue", label: "Quá hạn", icon: "st-overdue", cls: "st-overdue" },
    { key: "dueToday", label: "Đến hạn", icon: "st-dueToday", cls: "st-due-today" },
    { key: "dueSoon", label: "Sắp đến hạn", icon: "st-dueSoon", cls: "st-due-soon" },
    { key: "inProgress", label: "Đang thực hiện", icon: "st-inProgress", cls: "st-in-progress" },
    { key: "done", label: "Hoàn thành đúng hạn", icon: "st-done", cls: "st-done" },
    { key: "doneLate", label: "Hoàn thành trễ hạn", icon: "st-doneLate", cls: "st-done-late" },
    { key: "noDeadline", label: "Không thời hạn", icon: "st-noDeadline", cls: "st-no-deadline" },
  ];

  /**
   * Trả về nhãn tiếng Việt của một giá trị liệt kê, ví dụ `label("docType", "plan")`.
   *
   * Nhóm hoặc khóa không tồn tại → trả lại chính khóa, để lỗi dữ liệu vẫn nhìn thấy được.
   */
  function label(group, key) {
    var g = LABELS[group];
    return (g && g[key]) || key || "";
  }

  /**
   * Trả về một trong bảy trạng thái của một việc tại ngày demo.
   *
   * Vì sao: trạng thái luôn suy ra từ hạn và ngày hoàn thành, không lưu, nên không bao giờ
   * lệch với dữ liệu gốc. Dùng được cho cả nhiệm vụ lẫn đơn thư (truyền `completedAt`).
   *
   * Đã xong mà không có hạn → `done`. Chưa xong, không có hạn → `noDeadline`.
   * Hoàn thành đúng ngày hạn → `done`. Hạn là hôm nay → `dueToday`.
   * Còn 1 đến 3 ngày lịch → `dueSoon`.
   *
   * @param item - Có `deadline` và `completedAt` dạng `yyyy-MM-dd` hoặc `null`.
   */
  function getTaskStatus(item) {
    if (item.completedAt) {
      if (!item.deadline) return "done";
      return diffDays(item.deadline, item.completedAt) > 0 ? "doneLate" : "done";
    }
    if (!item.deadline) return "noDeadline";
    var left = diffDays(TODAY, item.deadline);
    if (left < 0) return "overdue";
    if (left === 0) return "dueToday";
    if (left <= DUE_SOON_DAYS) return "dueSoon";
    return "inProgress";
  }

  /**
   * Trả về thông tin hiển thị của một trạng thái: `{ key, label, icon, cls }`.
   *
   * Khóa lạ → trạng thái "không thời hạn" để không làm vỡ giao diện.
   */
  function statusInfo(key) {
    return (
      STATUSES.filter(function (s) {
        return s.key === key;
      })[0] || STATUSES[6]
    );
  }

  /**
   * Trả về HTML huy hiệu trạng thái (biểu tượng, nhãn và cặp màu token); không bao giờ chỉ có màu.
   *
   * @param label - Nhãn thay cho nhãn mặc định của nhiệm vụ, ví dụ nhãn riêng của đơn thư.
   */
  function statusBadge(key, label) {
    var s = statusInfo(key);
    return '<span class="badge ' + s.cls + '">' + icon(s.icon) + esc(label || s.label) + "</span>";
  }

  /**
   * Trả về câu mô tả thời gian còn lại của một việc, ví dụ "Còn 2 ngày", "Quá hạn 5 ngày".
   *
   * Không thời hạn hoặc hoàn thành đúng hạn → chuỗi rỗng (không đếm ngược).
   * Hoàn thành trễ → "Trễ N ngày".
   */
  function daysLeftText(item) {
    var status = getTaskStatus(item);
    if (status === "noDeadline" || status === "done") return "";
    if (status === "doneLate") return "Trễ " + diffDays(item.deadline, item.completedAt) + " ngày";
    var left = diffDays(TODAY, item.deadline);
    if (left < 0) return "Quá hạn " + -left + " ngày";
    if (left === 0) return "Hôm nay";
    return "Còn " + left + " ngày";
  }

  /* ------------------------------------------------------------------ */
  /* Store                                                               */
  /* ------------------------------------------------------------------ */
  var memoryStorage = {};
  var storage = (function () {
    try {
      var probe = "__danhai_probe__";
      window.localStorage.setItem(probe, "1");
      window.localStorage.removeItem(probe);
      return window.localStorage;
    } catch {
      return null;
    }
  })();

  /** Đọc một khóa từ `localStorage`, hoặc từ bộ nhớ tạm khi trình duyệt chặn `localStorage`. */
  function readKey(key) {
    if (storage) return storage.getItem(key);
    return Object.prototype.hasOwnProperty.call(memoryStorage, key) ? memoryStorage[key] : null;
  }

  /**
   * Ghi một khóa vào `localStorage` (hoặc bộ nhớ tạm).
   *
   * @returns `false` nếu ghi thất bại (hết dung lượng), để nơi gọi báo cho người dùng.
   */
  function writeKey(key, value) {
    try {
      if (storage) storage.setItem(key, value);
      else memoryStorage[key] = value;
      return true;
    } catch {
      return false;
    }
  }

  /** Xóa một khóa khỏi `localStorage` (hoặc bộ nhớ tạm). */
  function removeKey(key) {
    if (storage) storage.removeItem(key);
    else delete memoryStorage[key];
  }

  /** Trả về bản sao sâu của dữ liệu mẫu trong `data.js`. */
  function cloneSeed() {
    return JSON.parse(JSON.stringify(window.DEMO_SEED));
  }

  var cache = null;

  /**
   * Trả về toàn bộ dữ liệu demo (một đối tượng dùng chung, sửa trực tiếp rồi gọi `save`).
   *
   * Vì sao: cả bộ dữ liệu là một giá trị JSON dưới một khóa có phiên bản, nên đổi cấu trúc chỉ
   * cần tăng phiên bản khóa.
   *
   * Chưa có dữ liệu hoặc dữ liệu hỏng → nạp lại từ dữ liệu mẫu.
   */
  function getData() {
    if (cache) return cache;
    var raw = readKey(STORE_KEY);
    if (raw) {
      try {
        cache = JSON.parse(raw);
      } catch {
        cache = null;
      }
    }
    if (!cache) {
      cache = cloneSeed();
      writeKey(STORE_KEY, JSON.stringify(cache));
    }
    return cache;
  }

  /**
   * Lưu toàn bộ dữ liệu hiện tại để thao tác còn lại khi sang trang khác.
   *
   * @returns `false` nếu không lưu được (đã hiện thông báo lỗi).
   */
  function saveData() {
    var ok = writeKey(STORE_KEY, JSON.stringify(getData()));
    if (!ok) toast("Không lưu được dữ liệu trên trình duyệt này.", "error");
    return ok;
  }

  /** Khôi phục dữ liệu mẫu ban đầu và lưu lại; trang gọi xong nên tải lại để hiển thị. */
  function resetData() {
    cache = cloneSeed();
    writeKey(STORE_KEY, JSON.stringify(cache));
    return cache;
  }

  var idCounter = 0;

  /**
   * Sinh mã mới cho một bản ghi, ví dụ `newId("t")` → `t-m8k2a1`.
   *
   * Vì sao: kết hợp thời gian và bộ đếm nên hai lần gọi trong cùng mili giây vẫn khác nhau,
   * và không trùng mã của dữ liệu mẫu (`t01`…).
   */
  function newId(prefix) {
    idCounter += 1;
    return (prefix || "id") + "-" + Date.now().toString(36) + idCounter.toString(36);
  }

  /**
   * Tìm một bản ghi theo `id` trong một bộ sưu tập dạng mảng, ví dụ `find("tasks", "t01")`.
   *
   * @returns Bản ghi (sửa trực tiếp rồi `save`), hoặc `null` nếu không có.
   */
  function find(collection, id) {
    var list = getData()[collection];
    if (!Array.isArray(list) || !id) return null;
    for (var i = 0; i < list.length; i += 1) if (list[i].id === id) return list[i];
    return null;
  }

  /* ------------------------------------------------------------------ */
  /* Names                                                               */
  /* ------------------------------------------------------------------ */

  /** Trả về tên đơn vị theo mã; mã không có → chuỗi rỗng. */
  function unitName(id) {
    var u = find("units", id);
    return u ? u.name : "";
  }

  /** Trả về tên các đơn vị, nối bằng dấu phẩy; mảng rỗng → chuỗi rỗng. */
  function unitNames(ids) {
    return (ids || []).map(unitName).filter(Boolean).join(", ");
  }

  /** Trả về họ tên của tài khoản theo mã; mã không có → chuỗi rỗng. */
  function accountName(id) {
    var a = find("accounts", id);
    return a ? a.fullName : "";
  }

  /**
   * Trả về HTML các thẻ `<option>` của danh sách đơn vị, nhóm theo loại (ban, đoàn thể, chi bộ).
   *
   * @param selected - Mã đơn vị đang chọn, hoặc mảng mã (cho `select multiple`).
   * @param opts - `placeholder`: thêm một lựa chọn rỗng đầu danh sách với nhãn này;
   *   `kinds`: chỉ lấy các loại đơn vị này, ví dụ `["partyCell"]`.
   */
  function unitOptions(selected, opts) {
    opts = opts || {};
    var chosen = [].concat(selected || []);
    var kinds = opts.kinds || ["board", "massOrg", "partyCell", "other"];
    var html =
      opts.placeholder !== undefined
        ? '<option value="">' + esc(opts.placeholder) + "</option>"
        : "";
    kinds.forEach(function (kind) {
      var units = getData().units.filter(function (u) {
        // Retired units stay on old records but leave the choice lists.
        return u.kind === kind && (!u.retired || chosen.indexOf(u.id) >= 0);
      });
      if (!units.length) return;
      html += '<optgroup label="' + esc(label("unitKind", kind)) + '">';
      units.forEach(function (u) {
        html +=
          '<option value="' +
          esc(u.id) +
          '"' +
          (chosen.indexOf(u.id) >= 0 ? " selected" : "") +
          ">" +
          esc(u.name) +
          "</option>";
      });
      html += "</optgroup>";
    });
    return html;
  }

  /* ------------------------------------------------------------------ */
  /* Role and current user                                               */
  /* ------------------------------------------------------------------ */
  /** Nhãn trạng thái của đơn thư; các trạng thái không có ở đây dùng nhãn của nhiệm vụ. */
  var PETITION_STATUS_LABELS = {
    inProgress: "Đang xử lý",
    done: "Đã giải quyết",
    doneLate: "Giải quyết trễ hạn",
  };

  /** Trả về HTML huy hiệu trạng thái của một đơn thư, với nhãn nói về việc giải quyết đơn. */
  function petitionBadge(key) {
    return statusBadge(key, PETITION_STATUS_LABELS[key]);
  }

  var ROLE_USER = { admin: "a01", office: "a06", standing: "a02" };

  /** Trả về vai trò demo hiện tại: `admin`, `office` hoặc `standing`; mặc định `admin`. */
  function getRole() {
    var r = readKey(ROLE_KEY);
    return r === "office" || r === "standing" ? r : "admin";
  }

  /**
   * Đổi vai trò demo và chuyển người dùng hiện tại sang một tài khoản tiêu biểu của vai trò đó.
   *
   * Vì sao: tên người nhập trong lịch sử phải khớp vai trò đang xem.
   */
  function setRole(role) {
    writeKey(ROLE_KEY, role);
    writeKey(USER_KEY, ROLE_USER[role] || "a01");
  }

  /** Kiểm tra vai trò hiện tại có được tạo, sửa, nộp, duyệt không (Thường trực chỉ xem). */
  function canEdit() {
    return getRole() !== "standing";
  }

  /** Kiểm tra vai trò hiện tại có được mở mục đơn thư không (chỉ Văn phòng và quản trị). */
  function canSeePetitions() {
    return getRole() !== "standing";
  }

  /** Kiểm tra vai trò hiện tại có được mở các màn hình quản trị không. */
  function canSeeAdmin() {
    return getRole() === "admin";
  }

  /**
   * Trả về tài khoản đang đăng nhập.
   *
   * Chưa đăng nhập (mở thẳng một trang) → tài khoản tiêu biểu của vai trò hiện tại.
   */
  function currentUser() {
    return find("accounts", readKey(USER_KEY)) || find("accounts", ROLE_USER[getRole()]);
  }

  /**
   * Đăng nhập demo bằng tên đăng nhập: không kiểm mật khẩu thật, chỉ cần không để trống.
   *
   * @returns `{ ok: true, account }`, hoặc `{ ok: false, message }` với câu báo lỗi tiếng Việt
   *   khi để trống, sai tên đăng nhập, hoặc tài khoản bị khóa.
   */
  function login(username, password) {
    var name = String(username || "")
      .trim()
      .toLowerCase();
    if (!name || !password) return { ok: false, message: "Nhập tên đăng nhập và mật khẩu." };
    var account = getData().accounts.filter(function (a) {
      return a.username.toLowerCase() === name;
    })[0];
    if (!account) return { ok: false, message: "Tên đăng nhập hoặc mật khẩu không đúng." };
    if (account.locked) {
      return { ok: false, message: "Tài khoản đang bị khóa. Liên hệ quản trị viên để mở khóa." };
    }
    writeKey(ROLE_KEY, account.role);
    writeKey(USER_KEY, account.id);
    account.lastLoginAt = nowStamp();
    saveData();
    return { ok: true, account: account };
  }

  /** Đăng xuất demo: xóa người dùng hiện tại (vai trò giữ nguyên). */
  function logout() {
    removeKey(USER_KEY);
  }

  /**
   * Gỡ khỏi DOM mọi phần tử đánh dấu `data-requires="edit"` khi vai trò chỉ được xem.
   *
   * Vì sao: SPEC yêu cầu nút ghi vắng mặt hẳn, không chỉ bị vô hiệu hóa.
   *
   * @param root - Phần tử gốc cần quét; mặc định cả trang.
   */
  function applyRole(root) {
    if (canEdit()) return;
    root = root || document;
    if (root.matches && root.matches('[data-requires="edit"]')) {
      root.remove();
      return;
    }
    root.querySelectorAll('[data-requires="edit"]').forEach(function (el) {
      el.remove();
    });
  }

  /* ------------------------------------------------------------------ */
  /* Domain helpers                                                      */
  /* ------------------------------------------------------------------ */
  var ROMAN = ["I", "II", "III", "IV"];

  /**
   * Trả về khoảng ngày và nhãn của một kỳ thống kê.
   *
   * @param kind - `month` (index 1–12), `quarter` (1–4), `half` (1–2) hoặc `year`.
   * @param year - Năm, ví dụ 2027.
   * @param index - Số thứ tự kỳ trong năm; bỏ qua với `year`.
   * @returns `{ start, end, label }`, ngày dạng `yyyy-MM-dd`, ví dụ nhãn "Quý I/2027".
   */
  function periodRange(kind, year, index) {
    var first;
    var months;
    var text;
    if (kind === "month") {
      first = index;
      months = 1;
      text = "Tháng " + index + "/" + year;
    } else if (kind === "quarter") {
      first = (index - 1) * 3 + 1;
      months = 3;
      text = "Quý " + ROMAN[index - 1] + "/" + year;
    } else if (kind === "half") {
      first = index === 2 ? 7 : 1;
      months = 6;
      text = (index === 2 ? "6 tháng cuối năm " : "6 tháng đầu năm ") + year;
    } else {
      first = 1;
      months = 12;
      text = "Năm " + year;
    }
    var start = new Date(Date.UTC(year, first - 1, 1)).toISOString().slice(0, 10);
    var end = new Date(Date.UTC(year, first - 1 + months, 0)).toISOString().slice(0, 10);
    return { start: start, end: end, label: text };
  }

  /**
   * Tổng hợp thống kê đúng hạn: số việc được giao, hoàn thành đúng hạn, hoàn thành trễ, quá hạn.
   *
   * Vì sao: một việc thuộc kỳ khi hạn của nó nằm trong kỳ; việc không thời hạn không vào thống
   * kê. Việc chưa đến hạn và chưa xong được đếm vào `open` (giao nhưng chưa có kết quả). Chỉ
   * tính đơn vị chủ trì, không tính đơn vị phối hợp. Không chấm điểm, không xếp hạng: các dòng
   * sắp theo tên.
   *
   * Nhóm theo cá nhân → chỉ gồm việc có ghi tên người phụ trách.
   *
   * @param tasks - Danh sách nhiệm vụ (thường là `App.store.get().tasks`).
   * @param opts - `groupBy`: `unit` | `person` | `partyCell`; `start`, `end`: khoảng ngày.
   * @returns `{ rows, total }`, mỗi dòng
   *   `{ key, name, assigned, onTime, late, overdue, open }`.
   */
  function kpi(tasks, opts) {
    var groups = {};
    var total = {
      key: "total",
      name: "Tổng cộng",
      assigned: 0,
      onTime: 0,
      late: 0,
      overdue: 0,
      open: 0,
    };
    tasks.forEach(function (t) {
      // As in the app: a task belongs to the period of its assigned date; tasks without a
      // deadline count too (open while not done, on time once done).
      var assigned = t.assignedDate || t.deadline;
      if (!assigned || assigned < opts.start || assigned > opts.end) return;
      var key;
      var name;
      if (opts.groupBy === "person") {
        if (!t.assignee) return;
        key = t.assignee;
        name = t.assignee;
      } else {
        var unit = find("units", t.leadUnitId);
        if (!unit || (opts.groupBy === "partyCell" && unit.kind !== "partyCell")) return;
        key = unit.id;
        name = unit.name;
      }
      var row = groups[key];
      if (!row) {
        row = groups[key] = {
          key: key,
          name: name,
          assigned: 0,
          onTime: 0,
          late: 0,
          overdue: 0,
          open: 0,
        };
      }
      var status = getTaskStatus(t);
      var field =
        status === "done"
          ? "onTime"
          : status === "doneLate"
            ? "late"
            : status === "overdue"
              ? "overdue"
              : "open";
      [row, total].forEach(function (r) {
        r.assigned += 1;
        r[field] += 1;
      });
    });
    var rows = Object.keys(groups)
      .map(function (k) {
        return groups[k];
      })
      .sort(function (a, b) {
        return a.name.localeCompare(b.name, "vi");
      });
    return { rows: rows, total: total };
  }

  /**
   * Tính kỳ tiếp theo của một việc định kỳ: ngày giao và hạn dời thêm 1 tháng hoặc 1 quý.
   *
   * @returns `{ assignedDate, deadline }`, hoặc `null` nếu việc không định kỳ.
   */
  function nextOccurrence(task) {
    if (!task.recurrence) return null;
    var step = task.recurrence === "quarterly" ? 3 : 1;
    return {
      assignedDate: addMonths(task.assignedDate, step),
      deadline: task.deadline ? addMonths(task.deadline, step) : null,
    };
  }

  /**
   * Tạo và lưu kỳ tiếp theo của một việc định kỳ (như hệ thống sẽ tự làm đầu mỗi kỳ).
   *
   * Kỳ mới không mang theo tiến độ, gia hạn, sản phẩm; nội dung giữ nguyên.
   *
   * @returns Nhiệm vụ mới, hoặc `null` nếu việc không định kỳ.
   */
  function createNextOccurrence(task) {
    var next = nextOccurrence(task);
    if (!next) return null;
    var copy = JSON.parse(JSON.stringify(task));
    copy.id = newId("t");
    copy.assignedDate = next.assignedDate;
    copy.deadline = next.deadline;
    copy.completedAt = null;
    copy.deliverable = null;
    copy.progress = [];
    copy.extensions = [];
    copy.createdBy = "Hệ thống (việc định kỳ)";
    copy.createdAt = next.assignedDate + "T00:00";
    copy.previousOccurrenceId = task.id;
    getData().tasks.push(copy);
    saveData();
    return copy;
  }

  /**
   * Giả lập AI đọc một văn bản mới nhập và tạo bản nháp nhiệm vụ chờ Văn phòng rà soát.
   *
   * Vì sao: bản demo không gọi AI thật; bản nháp dựng từ số, trích yếu của văn bản theo một mẫu
   * cố định, có cả một đơn vị mơ hồ và một hạn tương đối để thấy chỗ cần sửa.
   *
   * Văn bản đã có bản nháp → trả về bản nháp sẵn có, không tạo trùng.
   *
   * @returns Bản trích xuất `{ documentId, status, createdAt, sourceParagraphs, tasks }`, hoặc
   *   `null` nếu không có văn bản này.
   */
  function simulateExtraction(documentId) {
    var doc = find("documents", documentId);
    if (!doc) return null;
    var existing = getData().extractions.filter(function (e) {
      return e.documentId === documentId;
    })[0];
    if (existing) return existing;
    var base = doc.issueDate && doc.issueDate > TODAY ? doc.issueDate : TODAY;
    var s1 =
      "Văn phòng Đảng ủy chủ trì tham mưu quán triệt, triển khai " +
      doc.number +
      " đến các chi bộ, ban, đoàn thể, hoàn thành trước ngày " +
      fmtDate(addDays(base, 14)) +
      ".";
    var s2 =
      "Giao Ủy ban nhân dân xã chủ trì, phối hợp với Ủy ban Mặt trận Tổ quốc Việt Nam xã xây dựng kế hoạch cụ thể để thực hiện, hoàn thành trong tháng " +
      Number(addMonths(base, 1).slice(5, 7)) +
      ".";
    var s3 =
      "Các chi bộ trực thuộc báo cáo kết quả thực hiện về Văn phòng Đảng ủy định kỳ hằng quý.";
    var lastDay = addDays(addMonths(base.slice(0, 8) + "01", 2), -1);
    var extraction = {
      documentId: documentId,
      status: "pending",
      createdAt: nowStamp(),
      createdBy: currentUser() ? currentUser().fullName : "",
      sourceParagraphs: [doc.summary + ".", "1. " + s1, "2. " + s2, "3. " + s3],
      tasks: [
        {
          id: newId("x"),
          content: "Quán triệt, triển khai " + doc.number + " đến các chi bộ, ban, đoàn thể",
          leadUnitText: "Văn phòng Đảng ủy",
          leadUnitId: "u01",
          coordinatingUnitIds: [],
          deadlineText: "trước ngày " + fmtDate(addDays(base, 14)),
          deadline: addDays(base, 14),
          sourceSentence: s1,
          confidence: "high",
          note: "",
        },
        {
          id: newId("x"),
          content: "Xây dựng kế hoạch cụ thể thực hiện " + doc.number,
          leadUnitText: "Ủy ban nhân dân xã",
          leadUnitId: "u05",
          coordinatingUnitIds: ["u08"],
          deadlineText: "trong tháng " + Number(addMonths(base, 1).slice(5, 7)),
          deadline: lastDay,
          sourceSentence: s2,
          confidence: "medium",
          note: "Hạn quy đổi từ “trong tháng” thành ngày cuối tháng.",
        },
        {
          id: newId("x"),
          content: "Báo cáo kết quả thực hiện " + doc.number + " về Văn phòng Đảng ủy",
          leadUnitText: "Các chi bộ trực thuộc",
          leadUnitId: null,
          coordinatingUnitIds: [],
          deadlineText: "định kỳ hằng quý",
          deadline: null,
          sourceSentence: s3,
          confidence: "low",
          note: "Đơn vị chủ trì không rõ: văn bản ghi chung “các chi bộ trực thuộc”. Hạn là định kỳ hằng quý, nên đánh dấu việc định kỳ.",
          suggestedRecurrence: "quarterly",
        },
      ],
    };
    getData().extractions.push(extraction);
    saveData();
    return extraction;
  }

  var USD_VND_RATE = 26200;

  /**
   * Trả về tình hình hạn mức AI của tháng demo, dùng chung cho trang Cài đặt và Trợ lý Đan Hải.
   *
   * Vì sao: một hạn mức cho cả cơ quan, gồm trích xuất và trợ lý (SPEC feat-assistant). Số đã
   * dùng = chi phí các lượt trích xuất trong tháng + chi phí trợ lý mẫu của tháng.
   *
   * @returns `{ ceilingVnd (null = không giới hạn), usedVnd, percent, reached, month ("3/2027"),
   *   resetsOn ("01/04/2027") }`.
   */
  function aiBudget() {
    var data = getData();
    // Older saved data has no budget block: take it from the seed without resetting the rest.
    if (!data.aiBudget) data.aiBudget = JSON.parse(JSON.stringify(window.DEMO_SEED.aiBudget));
    var month = TODAY.slice(0, 7);
    var usd = (data.aiCalls || []).reduce(function (n, c) {
      return c.at.slice(0, 7) === month ? n + c.usd : n;
    }, 0);
    usd += data.aiBudget.assistantUsdByMonth[month] || 0;
    var used = Math.round(usd * USD_VND_RATE);
    var ceiling = data.aiBudget.ceilingVnd;
    var next = addMonths(month + "-01", 1);
    return {
      ceilingVnd: ceiling,
      usedVnd: used,
      percent: ceiling ? Math.floor((used * 100) / ceiling) : ceiling === 0 ? 100 : 0,
      reached: ceiling !== null && used >= ceiling,
      month: Number(month.slice(5)) + "/" + month.slice(0, 4),
      resetsOn: fmtDate(next),
    };
  }

  /* ------------------------------------------------------------------ */
  /* UI helpers                                                          */
  /* ------------------------------------------------------------------ */
  var supportsPopover =
    typeof HTMLElement !== "undefined" && "showPopover" in HTMLElement.prototype;
  var toastRegion = null;

  /**
   * Hiện một thông báo ngắn ở góc màn hình, tự ẩn sau 4 giây.
   *
   * Vì sao: vùng thông báo là `popover` để nằm trên cả hộp thoại đang mở (top layer), và có
   * `role="status"` để trình đọc màn hình đọc lên.
   *
   * @param type - `success` (mặc định), `error` hoặc `info`.
   */
  function toast(message, type) {
    type = type || "success";
    if (!toastRegion) {
      toastRegion = document.createElement("div");
      toastRegion.className = "toast-region";
      toastRegion.setAttribute("role", "status");
      toastRegion.setAttribute("aria-live", "polite");
      if (supportsPopover) toastRegion.popover = "manual";
      document.body.appendChild(toastRegion);
    }
    var item = document.createElement("div");
    item.className = "toast toast-" + type;
    var iconName = type === "error" ? "circle-alert" : type === "info" ? "info" : "circle-check";
    item.innerHTML = icon(iconName) + "<span>" + esc(message) + "</span>";
    toastRegion.appendChild(item);
    if (supportsPopover) {
      // Hiện lại để vùng thông báo luôn ở trên cùng, kể cả khi vừa mở hộp thoại.
      if (toastRegion.matches(":popover-open")) toastRegion.hidePopover();
      toastRegion.showPopover();
    }
    setTimeout(function () {
      item.remove();
      if (supportsPopover && !toastRegion.children.length && toastRegion.matches(":popover-open")) {
        toastRegion.hidePopover();
      }
    }, 4000);
  }

  /**
   * Mở một hộp thoại `<dialog>` dạng modal và nâng cấp các ô chọn bên trong.
   *
   * @param target - Phần tử `dialog` hoặc `id` của nó.
   * @returns Phần tử hộp thoại, hoặc `null` nếu không tìm thấy.
   */
  function openDialog(target) {
    var dialog = typeof target === "string" ? document.getElementById(target) : target;
    if (!dialog) return null;
    upgradeSelects(dialog);
    if (!dialog.open) dialog.showModal();
    return dialog;
  }

  /** Đóng một hộp thoại `<dialog>` (nhận phần tử hoặc `id`). */
  function closeDialog(target) {
    var dialog = typeof target === "string" ? document.getElementById(target) : target;
    if (dialog && dialog.open) dialog.close();
  }

  /**
   * Hỏi xác nhận bằng hộp thoại riêng thay cho `window.confirm`.
   *
   * @param opts - `title`, `message`, `confirmLabel` (mặc định "Xác nhận"), `cancelLabel`
   *   (mặc định "Hủy"), `danger` (nút xác nhận dạng viền đỏ cho thao tác xóa, khóa).
   * @returns Promise trả `true` khi người dùng xác nhận, `false` khi hủy hoặc bấm Esc.
   */
  function confirmDialog(opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      var dialog = document.createElement("dialog");
      dialog.className = "dialog dialog-sm";
      dialog.setAttribute("aria-labelledby", "confirm-title");
      dialog.innerHTML =
        '<form method="dialog">' +
        '<div class="dialog-header"><h2 id="confirm-title">' +
        esc(opts.title || "Xác nhận") +
        "</h2></div>" +
        '<div class="dialog-body"><p>' +
        esc(opts.message || "") +
        "</p></div>" +
        '<div class="dialog-footer">' +
        '<button class="btn" value="cancel">' +
        esc(opts.cancelLabel || "Hủy") +
        "</button>" +
        '<button class="btn ' +
        (opts.danger ? "btn-danger" : "btn-primary") +
        '" value="ok">' +
        esc(opts.confirmLabel || "Xác nhận") +
        "</button></div></form>";
      document.body.appendChild(dialog);
      dialog.addEventListener("close", function () {
        resolve(dialog.returnValue === "ok");
        dialog.remove();
      });
      dialog.showModal();
    });
  }

  /**
   * Gắn hành vi cho một nhóm tab: chọn bằng chuột, phím mũi tên, Home, End; ẩn hiện panel.
   *
   * Markup: `<div class="tabs"><button class="tab" data-tab="all" aria-controls="p-all">…`.
   * Panel là phần tử có `id` trùng `aria-controls` (không bắt buộc, có thể chỉ dùng `onChange`).
   *
   * @param root - Phần tử `.tabs`.
   * @param onChange - Gọi với giá trị `data-tab` của tab vừa chọn.
   * @returns `{ select(key) }` để chọn tab từ code (ví dụ theo tham số trên URL).
   */
  function tabs(root, onChange) {
    var list = Array.prototype.slice.call(root.querySelectorAll(".tab"));
    root.setAttribute("role", "tablist");

    /** Chọn một tab, cập nhật ARIA, ẩn hiện panel và báo cho trang. */
    function select(tab, notify) {
      list.forEach(function (t) {
        var on = t === tab;
        t.setAttribute("aria-selected", on ? "true" : "false");
        t.tabIndex = on ? 0 : -1;
        var panel =
          t.getAttribute("aria-controls") &&
          document.getElementById(t.getAttribute("aria-controls"));
        if (panel) panel.hidden = !on;
      });
      if (notify && onChange) onChange(tab.dataset.tab);
    }

    list.forEach(function (t) {
      t.type = "button";
      t.setAttribute("role", "tab");
      t.addEventListener("click", function () {
        select(t, true);
      });
      t.addEventListener("keydown", function (e) {
        var i = list.indexOf(t);
        var next = null;
        if (e.key === "ArrowRight") next = list[(i + 1) % list.length];
        else if (e.key === "ArrowLeft") next = list[(i - 1 + list.length) % list.length];
        else if (e.key === "Home") next = list[0];
        else if (e.key === "End") next = list[list.length - 1];
        if (!next) return;
        e.preventDefault();
        next.focus();
        select(next, true);
      });
    });
    var initial =
      list.filter(function (t) {
        return t.getAttribute("aria-selected") === "true";
      })[0] || list[0];
    if (initial) select(initial, false);
    return {
      select: function (key) {
        var t = list.filter(function (x) {
          return x.dataset.tab === key;
        })[0];
        if (t) select(t, true);
      },
    };
  }

  /**
   * Trả về HTML trạng thái rỗng: biểu tượng, tiêu đề, lời giải thích và một hành động tùy chọn.
   *
   * @param opts - `icon` (mặc định `search`), `title`, `text`, `action` (HTML đã an toàn, ví dụ
   *   một liên kết hoặc nút).
   */
  function emptyState(opts) {
    opts = opts || {};
    return (
      '<div class="empty">' +
      icon(opts.icon || "search") +
      "<strong>" +
      esc(opts.title || "Không có mục nào phù hợp") +
      "</strong>" +
      (opts.text ? "<p>" + esc(opts.text) + "</p>" : "") +
      (opts.action || "") +
      "</div>"
    );
  }

  /**
   * Thay nội dung trang bằng trạng thái "không tìm thấy" kèm liên kết về danh sách.
   *
   * @param opts - `title`, `text`, `href` (trang danh sách), `linkLabel`.
   */
  function notFound(opts) {
    opts = opts || {};
    var page = document.getElementById("page");
    page.innerHTML =
      '<div class="card">' +
      emptyState({
        icon: "file",
        title: opts.title || "Không tìm thấy mục này",
        text: opts.text || "Mục cần mở không tồn tại hoặc đã bị xóa.",
        action:
          '<a class="btn" href="' +
          esc(opts.href || "overview.html") +
          '">' +
          icon("arrow-left") +
          esc(opts.linkLabel || "Quay lại danh sách") +
          "</a>",
      }) +
      "</div>";
  }

  /**
   * Vẽ bảng dữ liệu phía trình duyệt: tiêu đề cột dính, cuộn ngang riêng, dạng thẻ trên điện
   * thoại, phân trang, và trạng thái rỗng khi không có dòng nào.
   *
   * @param container - Phần tử chứa (nên là `.card.card-flush`); nội dung cũ bị thay.
   * @param opts - `columns`: mảng `{ key, label, render(row) → HTML đã thoát, className }`
   *   (`className: "num"` cho cột số, ngày); `rows`; `pageSize` (mặc định 20); `caption`
   *   (nhãn bảng cho trình đọc màn hình); `empty`: `{ title, text, action }`; `stack`: `false`
   *   để giữ dạng bảng trên điện thoại.
   * @returns `{ update(rows) }` để vẽ lại với dữ liệu mới (về trang 1).
   */
  function renderTable(container, opts) {
    var rows = opts.rows || [];
    var pageSize = opts.pageSize || 20;
    var current = 1;

    /** Vẽ lại bảng ở trang hiện tại. */
    function draw() {
      if (!rows.length) {
        container.innerHTML = emptyState(opts.empty);
        return;
      }
      var pages = Math.ceil(rows.length / pageSize);
      if (current > pages) current = pages;
      var from = (current - 1) * pageSize;
      var slice = rows.slice(from, from + pageSize);
      var head = opts.columns
        .map(function (c) {
          return (
            '<th scope="col"' +
            (c.className ? ' class="' + c.className + '"' : "") +
            ">" +
            esc(c.label) +
            "</th>"
          );
        })
        .join("");
      var body = slice
        .map(function (row) {
          return (
            "<tr>" +
            opts.columns
              .map(function (c) {
                var html = c.render ? c.render(row) : esc(row[c.key]);
                return (
                  '<td data-label="' +
                  esc(c.label) +
                  '"' +
                  (c.className ? ' class="' + c.className + '"' : "") +
                  ">" +
                  html +
                  "</td>"
                );
              })
              .join("") +
            "</tr>"
          );
        })
        .join("");
      var html =
        '<div class="table-wrap"><table class="table' +
        (opts.stack === false ? "" : " table-stack") +
        '">' +
        (opts.caption
          ? '<caption class="visually-hidden">' + esc(opts.caption) + "</caption>"
          : "") +
        "<thead><tr>" +
        head +
        "</tr></thead><tbody>" +
        body +
        "</tbody></table></div>";
      if (pages > 1) {
        html +=
          '<div class="pagination"><span class="tabular">Hiển thị ' +
          (from + 1) +
          "–" +
          (from + slice.length) +
          " trên " +
          rows.length +
          '</span><div class="actions">' +
          '<button type="button" class="btn btn-sm" data-page-step="-1"' +
          (current === 1 ? " disabled" : "") +
          ">" +
          icon("chevron-left") +
          "Trang trước</button>" +
          '<span class="tabular">Trang ' +
          current +
          "/" +
          pages +
          "</span>" +
          '<button type="button" class="btn btn-sm" data-page-step="1"' +
          (current === pages ? " disabled" : "") +
          ">Trang sau" +
          icon("chevron-right") +
          "</button></div></div>";
      }
      container.innerHTML = html;
    }

    container.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-page-step]");
      if (!btn || !container.contains(btn)) return;
      current += Number(btn.dataset.pageStep);
      draw();
      var wrap = container.querySelector(".table-wrap");
      if (wrap) wrap.scrollTop = 0;
    });
    draw();
    return {
      update: function (next) {
        rows = next || [];
        current = 1;
        draw();
      },
    };
  }

  /**
   * Trả về HTML thẻ "Tệp đính kèm" như ứng dụng: tên các tệp đã có, rồi ô chọn tệp và nút tải lên
   * (gỡ với vai trò chỉ xem). Bản mẫu chỉ ghi lại tên tệp, không tải tệp lên.
   *
   * @param names - Tên các tệp đã có.
   * @param hint - Dòng nhắc trên ô chọn tệp (mặc định "Mỗi tệp tối đa 20 MB.").
   */
  function filesCard(names, hint) {
    return (
      '<section class="card" aria-labelledby="files-title"><div class="card-header"><h2 class="section-title" id="files-title">Tệp đính kèm</h2></div>' +
      (names.length
        ? '<ul class="file-list">' +
          names
            .map(function (n) {
              return '<li><span class="file-chip">' + icon("paperclip") + esc(n) + "</span></li>";
            })
            .join("") +
          "</ul>"
        : '<p class="muted">Chưa có dữ liệu</p>') +
      '<div class="file-upload" data-requires="edit"><p class="small"><strong>' +
      esc(hint || "Mỗi tệp tối đa 20 MB.") +
      "</strong></p>" +
      '<div class="file-pick"><label class="btn" for="file-input">' +
      icon("paperclip") +
      'Chọn tệp</label><input type="file" id="file-input" class="visually-hidden" multiple><span class="small muted" id="file-name">Chưa chọn tệp</span></div>' +
      '<button type="button" class="btn" id="file-upload" disabled>' +
      icon("upload") +
      "Tải tệp lên</button></div></section>"
    );
  }

  /**
   * Gắn ô chọn tệp và nút "Tải tệp lên" của `filesCard`.
   *
   * @param onUpload - Nhận mảng tên tệp đã chọn khi bấm "Tải tệp lên".
   */
  function wireFiles(onUpload) {
    var input = document.getElementById("file-input");
    var button = document.getElementById("file-upload");
    if (!input || !button) return;
    input.addEventListener("change", function () {
      var names = Array.prototype.map.call(input.files, function (f) {
        return f.name;
      });
      document.getElementById("file-name").textContent = names.length
        ? names.join(", ")
        : "Chưa chọn tệp";
      button.disabled = !names.length;
    });
    button.addEventListener("click", function () {
      onUpload(
        Array.prototype.map.call(input.files, function (f) {
          return f.name;
        }),
      );
    });
  }

  /** Trả về HTML nút "Bộ lọc" (chỉ hiện dưới 768px) mở hoặc đóng thẻ lọc có `id` là `formId`. */
  function filterToggle(formId) {
    return (
      '<button type="button" class="btn filter-toggle" data-filter-toggle aria-controls="' +
      formId +
      '" aria-expanded="false">' +
      icon("filter") +
      "Bộ lọc</button>"
    );
  }

  /** Trả về HTML hai nút cuối thẻ lọc như ứng dụng: "Bỏ lọc" (đặt lại) và "Lọc" (áp dụng). */
  function filterActions(extraClass) {
    return (
      '<div class="filter-actions' +
      (extraClass ? " " + extraClass : "") +
      '"><button type="reset" class="btn">Bỏ lọc</button>' +
      '<button type="submit" class="btn btn-primary">Lọc</button></div>'
    );
  }

  /**
   * Tải xuống một tệp CSV (mở được bằng Excel) để giả lập chức năng "Xuất Excel".
   *
   * Vì sao: thêm BOM UTF-8 để Excel đọc đúng tiếng Việt có dấu; mọi ô được đặt trong ngoặc kép
   * nên dấu phẩy, xuống dòng trong nội dung không làm lệch cột.
   *
   * @param filename - Tên tệp, nên kết thúc bằng `.csv`.
   * @param headers - Mảng tên cột.
   * @param rows - Mảng các dòng, mỗi dòng là mảng giá trị (số, chuỗi, `null`).
   */
  function downloadCsv(filename, headers, rows) {
    var lines = [headers].concat(rows).map(function (row) {
      return row
        .map(function (v) {
          return '"' + String(v === null || v === undefined ? "" : v).replace(/"/g, '""') + '"';
        })
        .join(",");
    });
    var blob = new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
    toast("Đã xuất tệp " + filename + ".");
  }

  /** Đọc một tham số trên URL, ví dụ `query("id")`; không có → `null`. */
  function query(name) {
    return new URLSearchParams(window.location.search).get(name);
  }

  /* ------------------------------------------------------------------ */
  /* Custom select                                                       */
  /* ------------------------------------------------------------------ */
  var FILTER_THRESHOLD = 10;
  var POPUP_MAX_H = 360;
  var selectSeq = 0;
  var openState = null;

  /**
   * Chuẩn hóa chuỗi để so khớp không phân biệt dấu và hoa thường ("Đan Hải" → "dan hai").
   *
   * Vì sao: người dùng gõ không dấu khi lọc danh sách đơn vị tiếng Việt.
   */
  function fold(text) {
    return String(text)
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLowerCase();
  }

  /**
   * Nâng cấp mọi `select.select` chưa nâng cấp trong một vùng thành ô chọn theo kiểu sản phẩm.
   *
   * Vì sao: ô chọn gốc của trình duyệt không thống nhất giữa các máy và không lọc được danh sách
   * 40 đơn vị. Thẻ `select` gốc vẫn ở trong DOM và là nguồn sự thật (giá trị, sự kiện `change`,
   * `required`, `disabled`), nên trang chỉ cần viết `select` thường.
   *
   * @param root - Phần tử gốc; mặc định cả trang. Gọi lại nhiều lần không sao.
   */
  function upgradeSelects(root) {
    root = root || document;
    var list =
      root.matches && root.matches("select.select")
        ? [root]
        : root.querySelectorAll("select.select");
    Array.prototype.forEach.call(list, function (sel) {
      if (!sel.dataset.upgraded) upgradeSelect(sel);
    });
  }

  /** Dựng nút kích hoạt (combobox) và danh sách thẻ đã chọn cho một `select`. */
  function upgradeSelect(sel) {
    sel.dataset.upgraded = "1";
    if (!sel.id) sel.id = "sel-" + (selectSeq += 1);
    var wrap = document.createElement("div");
    wrap.className = "cs";
    sel.parentNode.insertBefore(wrap, sel);
    wrap.appendChild(sel);

    var trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "cs-trigger";
    trigger.id = sel.id + "-cs";
    trigger.setAttribute("role", "combobox");
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("aria-controls", sel.id + "-listbox");
    var lbl = document.querySelector('label[for="' + sel.id + '"]');
    if (lbl) {
      if (!lbl.id) lbl.id = sel.id + "-label";
      trigger.setAttribute("aria-labelledby", lbl.id);
    } else if (sel.getAttribute("aria-label")) {
      trigger.setAttribute("aria-label", sel.getAttribute("aria-label"));
    }
    if (sel.required) trigger.setAttribute("aria-required", "true");
    trigger.innerHTML =
      '<span class="cs-value"></span>' + icon("chevron-down", { className: "cs-chevron" });
    wrap.insertBefore(trigger, sel);

    sel.tabIndex = -1;
    sel.setAttribute("aria-hidden", "true");
    sel.classList.add("cs-native");

    var chips = null;
    if (sel.multiple) {
      chips = document.createElement("ul");
      chips.className = "cs-chips";
      wrap.appendChild(chips);
      chips.addEventListener("click", function (e) {
        var btn = e.target.closest("button[data-index]");
        if (!btn) return;
        sel.options[Number(btn.dataset.index)].selected = false;
        fireChange(sel);
        trigger.focus();
      });
    }
    sel._cs = { wrap: wrap, trigger: trigger, chips: chips };

    sel.addEventListener("focus", function () {
      trigger.focus();
    });
    sel.addEventListener("change", function () {
      refreshSelect(sel);
    });
    sel.addEventListener("invalid", function () {
      trigger.setAttribute("aria-invalid", "true");
    });
    if (sel.form) {
      sel.form.addEventListener("reset", function () {
        setTimeout(function () {
          refreshSelect(sel);
        });
      });
    }
    trigger.addEventListener("click", function () {
      if (openState && openState.sel === sel) closeSelect(true);
      else openSelect(sel);
    });
    trigger.addEventListener("keydown", function (e) {
      onSelectKey(e, sel, false);
    });
    refreshSelect(sel);
  }

  /** Phát sự kiện `input` và `change` trên `select` gốc như khi người dùng chọn. */
  function fireChange(sel) {
    sel.dispatchEvent(new Event("input", { bubbles: true }));
    sel.dispatchEvent(new Event("change", { bubbles: true }));
  }

  /**
   * Cập nhật phần hiển thị của ô chọn theo `select` gốc; gọi sau khi đổi `value`, danh sách
   * `option` hoặc `disabled` bằng code.
   *
   * `select` chưa nâng cấp → nâng cấp luôn.
   */
  function refreshSelect(sel) {
    if (!sel._cs) {
      if (sel.matches("select.select")) upgradeSelect(sel);
      return;
    }
    var trigger = sel._cs.trigger;
    var valueEl = trigger.querySelector(".cs-value");
    trigger.disabled = sel.disabled;
    var text;
    var empty;
    if (sel.multiple) {
      var picked = Array.prototype.filter.call(sel.options, function (o) {
        return o.selected && o.value !== "";
      });
      empty = !picked.length;
      text = empty
        ? sel.dataset.placeholder || "Chọn…"
        : picked.length === 1
          ? picked[0].text
          : "Đã chọn " + picked.length;
      sel._cs.chips.innerHTML = picked
        .map(function (o) {
          return (
            '<li class="cs-chip"><span>' +
            esc(o.text) +
            '</span><button type="button" data-index="' +
            o.index +
            '" aria-label="Bỏ chọn ' +
            esc(o.text) +
            '"' +
            (sel.disabled ? " disabled" : "") +
            ">" +
            icon("x") +
            "</button></li>"
          );
        })
        .join("");
      sel._cs.chips.hidden = picked.length < 2;
    } else {
      var opt = sel.options[sel.selectedIndex];
      text = opt ? opt.text : sel.dataset.placeholder || "";
      empty = !opt || opt.value === "";
    }
    valueEl.textContent = text;
    trigger.title = text;
    trigger.classList.toggle("is-placeholder", empty);
    if (sel.validity.valid) trigger.removeAttribute("aria-invalid");
    if (openState && openState.sel === sel) renderOptions(openState);
  }

  /** Mở danh sách lựa chọn của một ô chọn; đóng ô chọn khác đang mở. */
  function openSelect(sel) {
    if (sel.disabled) return;
    if (openState) closeSelect(false);
    var trigger = sel._cs.trigger;
    var multi = sel.multiple;
    var withFilter = multi || sel.options.length > FILTER_THRESHOLD;
    var popup = document.createElement("div");
    popup.className = "cs-popup";
    popup.id = sel.id + "-popup";
    if (supportsPopover) popup.popover = "manual";
    var labelledBy = trigger.getAttribute("aria-labelledby");
    popup.innerHTML =
      (withFilter
        ? '<div class="cs-filter"><input type="search" autocomplete="off" spellcheck="false" placeholder="Gõ để lọc…" aria-label="Lọc danh sách" role="combobox" aria-expanded="true" aria-autocomplete="list" aria-controls="' +
          sel.id +
          '-listbox"></div>'
        : "") +
      '<div class="cs-list" role="listbox" id="' +
      sel.id +
      '-listbox"' +
      (labelledBy
        ? ' aria-labelledby="' + labelledBy + '"'
        : ' aria-label="' + esc(trigger.getAttribute("aria-label") || "") + '"') +
      (multi ? ' aria-multiselectable="true"' : "") +
      "></div>";
    // Hộp thoại modal làm mọi phần tử ngoài nó trơ, nên danh sách phải nằm trong hộp thoại.
    var host = sel.closest("dialog") || document.body;
    host.appendChild(popup);
    if (supportsPopover) popup.showPopover();

    var state = {
      sel: sel,
      trigger: trigger,
      popup: popup,
      list: popup.querySelector(".cs-list"),
      filter: popup.querySelector(".cs-filter input"),
      items: [],
      active: -1,
      typed: "",
      typedAt: 0,
    };
    openState = state;
    trigger.setAttribute("aria-expanded", "true");
    renderOptions(state);
    var selectedPos = state.items.findIndex(function (el) {
      return el.getAttribute("aria-selected") === "true";
    });
    setActive(state, selectedPos >= 0 ? selectedPos : 0);
    positionPopup(state);

    state.list.addEventListener("mousedown", function (e) {
      e.preventDefault();
    });
    state.list.addEventListener("click", function (e) {
      var opt = e.target.closest('[role="option"]');
      if (opt) choose(state, Number(opt.dataset.index));
    });
    if (state.filter) {
      state.filter.addEventListener("input", function () {
        renderOptions(state);
        setActive(state, 0);
        positionPopup(state);
      });
      state.filter.addEventListener("keydown", function (e) {
        onSelectKey(e, sel, true);
      });
      state.filter.focus();
    }
    state.onDocPointer = function (e) {
      if (!popup.contains(e.target) && !sel._cs.wrap.contains(e.target)) closeSelect(false);
    };
    state.onFocusIn = function (e) {
      if (!popup.contains(e.target) && e.target !== trigger) closeSelect(false);
    };
    state.onViewport = function (e) {
      if (e && e.target && e.target.nodeType === 1 && popup.contains(e.target)) return;
      var r = trigger.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) closeSelect(false);
      else positionPopup(state);
    };
    document.addEventListener("pointerdown", state.onDocPointer, true);
    document.addEventListener("focusin", state.onFocusIn);
    window.addEventListener("scroll", state.onViewport, true);
    window.addEventListener("resize", state.onViewport);
  }

  /** Đóng danh sách đang mở; `focusTrigger` đưa tiêu điểm về nút kích hoạt. */
  function closeSelect(focusTrigger) {
    var state = openState;
    if (!state) return;
    openState = null;
    document.removeEventListener("pointerdown", state.onDocPointer, true);
    document.removeEventListener("focusin", state.onFocusIn);
    window.removeEventListener("scroll", state.onViewport, true);
    window.removeEventListener("resize", state.onViewport);
    state.trigger.setAttribute("aria-expanded", "false");
    state.trigger.removeAttribute("aria-activedescendant");
    if (focusTrigger) state.trigger.focus();
    state.popup.remove();
  }

  /** Vẽ lại các lựa chọn theo chuỗi lọc hiện tại, có tiêu đề nhóm cho `optgroup`. */
  function renderOptions(state) {
    var sel = state.sel;
    var q = state.filter ? fold(state.filter.value.trim()) : "";
    var html = "";
    var lastGroup = null;
    Array.prototype.forEach.call(sel.options, function (o) {
      if (sel.multiple && o.value === "") return;
      if (q && fold(o.text).indexOf(q) < 0) return;
      var group = o.parentElement.tagName === "OPTGROUP" ? o.parentElement.label : null;
      if (group && group !== lastGroup) {
        html += '<div class="cs-group" role="presentation">' + esc(group) + "</div>";
      }
      lastGroup = group;
      var selected = o.selected && !(sel.multiple && o.value === "");
      var mark = sel.multiple
        ? '<span class="cs-box">' + (selected ? icon("check") : "") + "</span>"
        : '<span class="cs-mark">' + (selected ? icon("check") : "") + "</span>";
      html +=
        '<div class="cs-option" role="option" id="' +
        sel.id +
        "-opt-" +
        o.index +
        '" data-index="' +
        o.index +
        '" aria-selected="' +
        (selected ? "true" : "false") +
        '"' +
        (o.disabled ? ' aria-disabled="true"' : "") +
        ">" +
        mark +
        "<span>" +
        esc(o.text) +
        "</span></div>";
    });
    state.list.innerHTML = html || '<div class="cs-empty">Không có mục phù hợp</div>';
    state.items = Array.prototype.slice.call(
      state.list.querySelectorAll('[role="option"]:not([aria-disabled="true"])'),
    );
    if (state.active >= state.items.length) state.active = state.items.length - 1;
    if (state.active >= 0) setActive(state, state.active);
  }

  /** Đánh dấu lựa chọn đang trỏ bằng bàn phím và cuộn tới nó. */
  function setActive(state, pos) {
    state.list.querySelectorAll(".is-active").forEach(function (el) {
      el.classList.remove("is-active");
    });
    if (!state.items.length) {
      state.active = -1;
      state.trigger.removeAttribute("aria-activedescendant");
      if (state.filter) state.filter.removeAttribute("aria-activedescendant");
      return;
    }
    pos = Math.max(0, Math.min(pos, state.items.length - 1));
    state.active = pos;
    var el = state.items[pos];
    el.classList.add("is-active");
    state.trigger.setAttribute("aria-activedescendant", el.id);
    if (state.filter) state.filter.setAttribute("aria-activedescendant", el.id);
    el.scrollIntoView({ block: "nearest" });
  }

  /**
   * Chọn một lựa chọn: ô chọn đơn thì đóng lại, ô chọn nhiều thì bật/tắt và giữ danh sách mở.
   *
   * @param index - Chỉ số `option` trong `select` gốc.
   */
  function choose(state, index) {
    var sel = state.sel;
    var opt = sel.options[index];
    if (!opt || opt.disabled) return;
    if (sel.multiple) {
      opt.selected = !opt.selected;
      var pos = state.active;
      fireChange(sel);
      setActive(state, pos);
      return;
    }
    var changed = sel.selectedIndex !== index;
    sel.selectedIndex = index;
    closeSelect(true);
    if (changed) fireChange(sel);
    else refreshSelect(sel);
  }

  /**
   * Xử lý phím cho ô chọn theo mẫu combobox chỉ-chọn của WAI-ARIA.
   *
   * Đóng: mũi tên, Enter, Space, Alt+Xuống mở; gõ chữ mở và nhảy tới mục khớp.
   * Mở: Lên/Xuống/Home/End di chuyển, Enter (và Space trên nút) chọn, Esc đóng và trả tiêu điểm,
   * Tab đóng và đi tiếp. Gõ chữ trên nút nhảy tới mục bắt đầu bằng chữ đó (không phân biệt dấu).
   *
   * @param inFilter - Sự kiện đến từ ô lọc (Space, Home, End thuộc về ô nhập).
   */
  function onSelectKey(e, sel, inFilter) {
    var state = openState && openState.sel === sel ? openState : null;
    var key = e.key;
    var printable = key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey;
    if (!state) {
      if (key === "ArrowDown" || key === "ArrowUp" || key === "Enter" || key === " ") {
        e.preventDefault();
        openSelect(sel);
      } else if (key === "Home" || key === "End") {
        e.preventDefault();
        openSelect(sel);
        if (openState) setActive(openState, key === "Home" ? 0 : openState.items.length - 1);
      } else if (printable) {
        openSelect(sel);
        if (openState && openState.filter) openState.filter.value = key;
        if (openState && openState.filter) {
          renderOptions(openState);
          setActive(openState, 0);
          e.preventDefault();
        } else if (openState) {
          typeAhead(openState, key);
        }
      }
      return;
    }
    if (key === "ArrowDown" && !e.altKey) {
      e.preventDefault();
      setActive(state, state.active + 1);
    } else if (key === "ArrowUp") {
      e.preventDefault();
      if (e.altKey) closeSelect(true);
      else setActive(state, state.active - 1);
    } else if ((key === "Home" || key === "End") && !inFilter) {
      e.preventDefault();
      setActive(state, key === "Home" ? 0 : state.items.length - 1);
    } else if (key === "PageDown" || key === "PageUp") {
      e.preventDefault();
      setActive(state, state.active + (key === "PageDown" ? 10 : -10));
    } else if (key === "Enter" || (key === " " && !inFilter)) {
      e.preventDefault();
      if (state.active >= 0) choose(state, Number(state.items[state.active].dataset.index));
    } else if (key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      closeSelect(true);
    } else if (key === "Tab") {
      // Đưa tiêu điểm về nút trước, để Tab đi tiếp từ vị trí của ô chọn trên trang.
      closeSelect(inFilter);
    } else if (printable && !inFilter) {
      e.preventDefault();
      typeAhead(state, key);
    }
  }

  /** Nhảy tới lựa chọn bắt đầu bằng các chữ vừa gõ (gõ liên tiếp trong 0,6 giây được nối lại). */
  function typeAhead(state, ch) {
    var now = Date.now();
    state.typed = now - state.typedAt > 600 ? fold(ch) : state.typed + fold(ch);
    state.typedAt = now;
    var n = state.items.length;
    var start = state.typed.length === 1 ? state.active + 1 : state.active;
    for (var i = 0; i < n; i += 1) {
      var pos = (start + i + n) % n;
      var text = fold(state.items[pos].textContent.trim());
      if (text.indexOf(state.typed) === 0) {
        setActive(state, pos);
        return;
      }
    }
  }

  /**
   * Đặt danh sách ngay dưới nút kích hoạt, lật lên trên khi phía dưới không đủ chỗ.
   *
   * Vì sao: danh sách nằm ở top layer với `position: fixed`, nên không bị bảng cuộn ngang, thẻ
   * `overflow: hidden` hay hộp thoại cắt mất; vị trí tính lại khi cuộn hoặc đổi cỡ cửa sổ.
   */
  function positionPopup(state) {
    var popup = state.popup;
    var r = state.trigger.getBoundingClientRect();
    var vw = document.documentElement.clientWidth;
    var vh = window.innerHeight;
    var gap = 4;
    var margin = 8;
    popup.style.minWidth = Math.min(r.width, vw - 2 * margin) + "px";
    popup.style.maxWidth = Math.min(vw - 2 * margin, Math.max(r.width, 480)) + "px";
    popup.style.maxHeight = POPUP_MAX_H + "px";
    var natural = popup.offsetHeight;
    var below = vh - r.bottom - gap - margin;
    var above = r.top - gap - margin;
    var flip = below < Math.min(natural, 200) && above > below;
    var room = flip ? above : below;
    popup.style.maxHeight = Math.max(120, Math.min(POPUP_MAX_H, room)) + "px";
    var h = popup.offsetHeight;
    var w = popup.offsetWidth;
    popup.style.left = Math.max(margin, Math.min(r.left, vw - w - margin)) + "px";
    popup.style.top = (flip ? r.top - gap - h : r.bottom + gap) + "px";
    popup.dataset.side = flip ? "top" : "bottom";
  }

  /* ------------------------------------------------------------------ */
  /* Shell                                                               */
  /* ------------------------------------------------------------------ */
  var NAV = [
    { key: "overview", href: "overview.html", label: "Tổng quan", icon: "layout-dashboard" },
    { key: "schedule", href: "schedule.html", label: "Lịch công tác", icon: "calendar" },
    { key: "documents", href: "documents.html", label: "Văn bản", icon: "file-text" },
    { key: "tasks", href: "tasks.html", label: "Nhiệm vụ", icon: "list-checks" },
    { key: "program", href: "program.html", label: "Chương trình công tác năm", icon: "book-open" },
    {
      key: "petitions",
      href: "petitions.html",
      label: "Đơn thư",
      icon: "inbox",
      needs: "petitions",
    },
    { key: "kpi", href: "kpi.html", label: "Thống kê đúng hạn", icon: "chart-column" },
    { key: "assistant", href: "assistant.html", label: "Trợ lý Đan Hải", icon: "message-square" },
    {
      key: "admin-users",
      href: "admin-users.html",
      label: "Tài khoản",
      icon: "users",
      needs: "admin",
    },
    {
      key: "admin-units",
      href: "admin-units.html",
      label: "Đơn vị",
      icon: "building-2",
      needs: "admin",
    },
    {
      key: "admin-settings",
      href: "admin-settings.html",
      label: "Cài đặt",
      icon: "settings",
      needs: "admin",
    },
  ];

  // Trang nào cần quyền gì; trang không có trong bảng ai cũng xem được.
  var PAGE_ACCESS = {
    petitions: "petitions",
    "petition-detail": "petitions",
    "admin-users": "admin",
    "admin-units": "admin",
    "admin-settings": "admin",
    "document-new": "edit",
    "task-new": "edit",
  };

  /** Kiểm tra vai trò hiện tại có được mở một trang (theo `data-page`) không. */
  function canSeePage(page) {
    var need = PAGE_ACCESS[page];
    if (need === "petitions") return canSeePetitions();
    if (need === "admin") return canSeeAdmin();
    if (need === "edit") return canEdit();
    return true;
  }

  /** Trả về khóa mục điều hướng cần tô sáng cho trang hiện tại. */
  function activeNavKey(page) {
    if (page === "document-new" || page === "document-detail" || page === "extraction")
      return "documents";
    if (page === "task-detail" || page === "task-new") return "tasks";
    if (page === "petition-detail") return "petitions";
    return page;
  }

  /** Trả về HTML một mục điều hướng. */
  function navItem(item, active) {
    return (
      '<li><a class="nav-item" href="' +
      item.href +
      '"' +
      (item.key === active ? ' aria-current="page"' : "") +
      ">" +
      icon(item.icon) +
      "<span>" +
      esc(item.label) +
      "</span></a></li>"
    );
  }

  /**
   * Mở hộp thoại "Đổi mật khẩu" như ứng dụng. Bản mẫu không lưu mật khẩu: chỉ kiểm tra độ dài
   * mật khẩu mới (8 đến 72 ký tự) rồi báo đã đổi.
   */
  function openPasswordDialog() {
    var dialog = document.createElement("dialog");
    dialog.className = "dialog dialog-sm";
    dialog.setAttribute("aria-labelledby", "pw-title");
    dialog.innerHTML =
      '<form novalidate><div class="dialog-header"><h2 id="pw-title">Đổi mật khẩu</h2>' +
      '<button type="button" class="btn btn-ghost btn-icon" data-dialog-close aria-label="Đóng">' +
      icon("x") +
      '</button></div><div class="dialog-body">' +
      '<div class="field"><label for="pw-current">Mật khẩu hiện tại</label>' +
      '<input type="password" id="pw-current" autocomplete="current-password" required></div>' +
      '<div class="field"><label for="pw-new">Mật khẩu mới</label>' +
      '<input type="password" id="pw-new" autocomplete="new-password" minlength="8" maxlength="72" required aria-describedby="pw-help">' +
      '<p class="help" id="pw-help">Mật khẩu mới cần từ 8 đến 72 ký tự.</p></div>' +
      '<p class="error" id="pw-error" role="alert" hidden></p></div>' +
      '<div class="dialog-footer"><button type="button" class="btn" data-dialog-close>Hủy</button>' +
      '<button type="submit" class="btn btn-primary">Lưu</button></div></form>';
    document.body.appendChild(dialog);
    dialog.addEventListener("close", function () {
      dialog.remove();
    });
    dialog.querySelector("form").addEventListener("submit", function (e) {
      e.preventDefault();
      var current = dialog.querySelector("#pw-current").value;
      var next = dialog.querySelector("#pw-new").value;
      var err = dialog.querySelector("#pw-error");
      if (!current || next.length < 8 || next.length > 72) {
        err.textContent = "Mật khẩu hiện tại không đúng hoặc mật khẩu mới chưa đạt yêu cầu.";
        err.hidden = false;
        return;
      }
      dialog.close();
      toast("Đã đổi mật khẩu.");
    });
    openDialog(dialog);
    dialog.querySelector("#pw-current").focus();
  }

  /**
   * Dựng khung trang quanh `#page`: thanh bên, thanh trên cùng, nhãn bản mẫu, bộ chọn vai trò,
   * nút khôi phục dữ liệu mẫu; rồi chặn trang nếu vai trò không được xem.
   */
  function renderShell() {
    var body = document.body;
    var pageKey = body.dataset.page || "";
    var page = document.getElementById("page");
    var role = getRole();
    var user = currentUser();
    var active = activeNavKey(pageKey);
    var visible = NAV.filter(function (n) {
      return !n.needs || (n.needs === "petitions" ? canSeePetitions() : canSeeAdmin());
    });
    var main = visible.filter(function (n) {
      return n.needs !== "admin";
    });
    var admin = visible.filter(function (n) {
      return n.needs === "admin";
    });

    var shell = document.createElement("div");
    shell.className = "shell";
    shell.innerHTML =
      '<aside class="sidebar" id="sidebar" aria-label="Điều hướng chính">' +
      '<a class="brand" href="overview.html"><span class="brand-mark">' +
      icon("emblem") +
      '</span><span><span class="brand-name">Đảng ủy xã Đan Hải</span><span class="brand-sub">Theo dõi nhiệm vụ</span></span></a>' +
      '<nav class="nav" aria-label="Chức năng"><ul>' +
      main
        .map(function (n) {
          return navItem(n, active);
        })
        .join("") +
      "</ul>" +
      (admin.length
        ? '<p class="nav-group-label" id="nav-admin">Quản trị</p><ul aria-labelledby="nav-admin">' +
          admin
            .map(function (n) {
              return navItem(n, active);
            })
            .join("") +
          "</ul>"
        : "") +
      "</nav>" +
      '<div class="sidebar-user"><strong>' +
      esc(user ? user.fullName : "") +
      "</strong>" +
      esc(user ? user.position || label("role", role) : "") +
      '<div class="sidebar-user-actions"><button type="button" data-change-password>' +
      icon("key-round") +
      "Đổi mật khẩu</button>" +
      '<a href="index.html" data-logout>' +
      icon("log-out") +
      "Đăng xuất</a></div></div>" +
      "</aside>" +
      '<div class="drawer-backdrop" data-drawer-close></div>' +
      '<div class="main">' +
      '<p class="demo-banner">Bản mẫu thử nghiệm, dữ liệu giả lập. Ngày giả định: ' +
      fmtDay(TODAY) +
      ".</p>" +
      '<header class="topbar">' +
      '<button type="button" class="btn btn-ghost btn-icon menu-btn" aria-label="Mở menu" aria-controls="sidebar" aria-expanded="false">' +
      icon("menu") +
      "</button>" +
      '<h1 class="topbar-title">' +
      esc(body.dataset.title || document.title) +
      "</h1>" +
      '<div class="topbar-tools">' +
      '<label class="visually-hidden" for="demo-role">Vai trò thử nghiệm</label>' +
      '<select class="select" id="demo-role">' +
      ["admin", "office", "standing"]
        .map(function (r) {
          return (
            '<option value="' +
            r +
            '"' +
            (r === role ? " selected" : "") +
            ">Vai trò: " +
            esc(label("role", r)) +
            (r === "standing" ? " (chỉ xem)" : "") +
            "</option>"
          );
        })
        .join("") +
      "</select>" +
      '<button type="button" class="btn btn-collapse" id="demo-reset" title="Khôi phục dữ liệu mẫu">' +
      icon("rotate-ccw") +
      '<span class="btn-text">Khôi phục dữ liệu mẫu</span></button>' +
      "</div></header>" +
      '<div class="content"></div>' +
      "</div>";

    page.parentNode.insertBefore(shell, page);
    shell.querySelector(".content").appendChild(page);
    page.tabIndex = -1;
    var skip = document.createElement("a");
    skip.className = "skip-link";
    skip.href = "#page";
    skip.textContent = "Bỏ qua thanh điều hướng";
    body.insertBefore(skip, body.firstChild);

    var menuBtn = shell.querySelector(".menu-btn");

    /** Mở hoặc đóng ngăn kéo điều hướng trên màn hình hẹp. */
    function setDrawer(open) {
      shell.classList.toggle("drawer-open", open);
      menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
      if (open) {
        var first = shell.querySelector(".nav-item");
        if (first) first.focus();
      }
    }
    menuBtn.addEventListener("click", function () {
      setDrawer(!shell.classList.contains("drawer-open"));
    });
    shell.querySelector("[data-drawer-close]").addEventListener("click", function () {
      setDrawer(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && shell.classList.contains("drawer-open")) {
        setDrawer(false);
        menuBtn.focus();
      }
    });

    shell.querySelector("[data-logout]").addEventListener("click", logout);
    shell.querySelector("[data-change-password]").addEventListener("click", function () {
      setDrawer(false);
      openPasswordDialog();
    });
    shell.querySelector("#demo-role").addEventListener("change", function (e) {
      setRole(e.target.value);
      window.location.reload();
    });
    shell.querySelector("#demo-reset").addEventListener("click", function () {
      confirmDialog({
        title: "Khôi phục dữ liệu mẫu",
        message: "Mọi thay đổi đã nhập trong bản mẫu sẽ bị xóa và dữ liệu trở về ban đầu.",
        confirmLabel: "Khôi phục",
        danger: true,
      }).then(function (ok) {
        if (!ok) return;
        resetData();
        window.location.reload();
      });
    });

    if (!canSeePage(pageKey)) {
      pageAllowed = false;
      page.innerHTML =
        '<div class="card">' +
        emptyState({ icon: "lock", title: "Tài khoản không có quyền mở trang này." }) +
        "</div>";
    }
  }

  var pageAllowed = true;

  /**
   * Đăng ký hàm khởi tạo của trang; chỉ chạy khi vai trò được xem trang này.
   *
   * Sau khi hàm chạy xong, gỡ các nút ghi với vai trò chỉ xem và nâng cấp các ô chọn mới.
   *
   * @param init - Hàm dựng nội dung trang, chạy ngay (DOM đã sẵn sàng vì script ở cuối `body`).
   */
  function page(init) {
    if (!pageAllowed) return;
    init();
    var root = document.getElementById("page");
    if (root) {
      applyRole(root);
      upgradeSelects(root);
    }
  }

  /**
   * Theo dõi DOM: phần tử mới chèn vào (sau khi vẽ lại bảng, mở hộp thoại) tự được gỡ nút ghi
   * theo vai trò và nâng cấp ô chọn, để trang không phải nhớ gọi lại.
   */
  function observeDom() {
    var observer = new MutationObserver(function (records) {
      records.forEach(function (rec) {
        rec.addedNodes.forEach(function (node) {
          if (node.nodeType !== 1 || !node.isConnected) return;
          applyRole(node);
          if (node.isConnected) upgradeSelects(node);
        });
      });
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  /** Gắn các thao tác chung: nút mở/đóng hộp thoại khai báo bằng thuộc tính `data-dialog-*`. */
  function wireGlobal() {
    document.addEventListener("click", function (e) {
      // "Bộ lọc" button on phones: shows or hides the filter card named by `aria-controls`.
      var toggle = e.target.closest("[data-filter-toggle]");
      if (toggle) {
        var card = document.getElementById(toggle.getAttribute("aria-controls"));
        var open = toggle.getAttribute("aria-expanded") !== "true";
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
        if (card) card.classList.toggle("is-open", open);
        return;
      }
      var opener = e.target.closest("[data-dialog-open]");
      if (opener) {
        openDialog(opener.getAttribute("data-dialog-open"));
        return;
      }
      var closer = e.target.closest("[data-dialog-close]");
      if (closer) {
        var dlg = closer.closest("dialog");
        if (dlg) dlg.close();
      }
    });
  }

  /** Khởi động: dựng khung (trừ trang đăng nhập), gỡ nút ghi theo vai trò, nâng cấp ô chọn. */
  function init() {
    getData();
    if (document.body.dataset.shell !== "none") renderShell();
    applyRole(document);
    upgradeSelects(document);
    wireGlobal();
    observeDom();
  }

  window.App = {
    TODAY: TODAY,
    DUE_SOON_DAYS: DUE_SOON_DAYS,
    STATUSES: STATUSES,
    LABELS: LABELS,
    page: page,
    icon: icon,
    esc: esc,
    fmtDate: fmtDate,
    fmtDateTime: fmtDateTime,
    fmtDay: fmtDay,
    weekday: weekday,
    diffDays: diffDays,
    addDays: addDays,
    addMonths: addMonths,
    weekStart: weekStart,
    isWorkingDay: isWorkingDay,
    addWorkingDays: addWorkingDays,
    petitionDeadline: petitionDeadline,
    nowStamp: nowStamp,
    label: label,
    getTaskStatus: getTaskStatus,
    statusInfo: statusInfo,
    statusBadge: statusBadge,
    petitionBadge: petitionBadge,
    daysLeftText: daysLeftText,
    store: { get: getData, save: saveData, reset: resetData, newId: newId, find: find },
    unitName: unitName,
    unitNames: unitNames,
    accountName: accountName,
    unitOptions: unitOptions,
    getRole: getRole,
    setRole: setRole,
    canEdit: canEdit,
    canSeePetitions: canSeePetitions,
    canSeeAdmin: canSeeAdmin,
    applyRole: applyRole,
    currentUser: currentUser,
    login: login,
    logout: logout,
    periodRange: periodRange,
    kpi: kpi,
    nextOccurrence: nextOccurrence,
    createNextOccurrence: createNextOccurrence,
    simulateExtraction: simulateExtraction,
    aiBudget: aiBudget,
    toast: toast,
    openDialog: openDialog,
    closeDialog: closeDialog,
    confirm: confirmDialog,
    tabs: tabs,
    emptyState: emptyState,
    notFound: notFound,
    renderTable: renderTable,
    downloadCsv: downloadCsv,
    filterToggle: filterToggle,
    filesCard: filesCard,
    wireFiles: wireFiles,
    filterActions: filterActions,
    query: query,
    upgradeSelects: upgradeSelects,
    refreshSelect: refreshSelect,
  };

  init();
})();
