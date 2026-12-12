# tix-me

a personal self-hosted streaming client for android that connects to your personal pc or home media server to browse and stream movies, series, and anime. this initial version only includes the front-end and user interface without a backend implementation because im LAZY.

---

## purpose

- organize personal video libraries from your host pc into movies, series, and anime categories with custom folders
- stream video files directly from your personal server over a local area network (lan) or remote public connection without third-party cloud subscriptions
- track watched episodes, rate titles, and maintain a portable catalog with manual backup files

---

## features

- sidebar navigation to switch between movie, series, and anime libraries displayed in a cover-art grid
- media item management with custom titles, 1 to 10 rating scale, and cover images
- custom folders with cover art to group related titles and reorder items freely
- interactive episode tracker for series and anime to mark single or all episodes as watched and monitor progress
- in-category search and a full grid view to locate titles and jump directly to their library position
- manual drag-and-drop reordering for media cards and folders
- multi-select mode for batch moving or deleting items with confirmation dialogs, plus a dedicated edit selection mode
- quick preview modal showing title details and episode progress summary
- light and dark theme options saved persistently in settings
- full library export and import into a single backup file for device migration
- mobile-friendly navigation with a floating action button and layered hardware back-button handling

---

## streaming architecture

the application acts as a mobile client that streams media hosted on your personal computer rather than storing large video files on your phone.

- host media server: a lightweight backend service on your pc indexes local video directories and exposes them via http/https endpoints supporting byte-range requests (`http 206 partial content`) for smooth video seeking and buffering
- local network mode (lan): when your phone and pc are connected to the same wi-fi router, the client communicates directly with the host using its local ip address (e.g., `192.168.x.x`) for low-latency, high-bitrate streaming
- remote public mode: when outside your home network, the client connects to the host over the internet via port forwarding, reverse proxy, or secure tunneling (such as cloudflare tunnel or wireguard/tailscale)
- current version scope: the backend media indexer and streaming server are not yet implemented in this repository; the current build focuses strictly on the front-end client interface and local catalog state management

---

## tech stack

modern web technologies (html, css, javascript), and capacitor for android packaging.

---

## installation

download the `.apk` file and open it on your android device to install.

since the application is distributed outside the official app store, android will prompt a security warning. allow installation from unknown sources in your device settings to proceed.

---

## library data and backup

catalog metadata, ratings, folder structures, and episode progress are stored locally within the application storage on your device.

- use the export feature in the settings menu to generate a standalone backup file
- import the backup file anytime to restore your library structure on the same or a new device
- uninstalling the application without exporting a backup will permanently remove your local catalog data