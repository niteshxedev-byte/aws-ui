# 🎵 Apple Music-Inspired Cross-Platform Player & 5-User Party Sync

> [!IMPORTANT]
> This project is not affiliated with, endorsed by, or connected to Apple Inc., Apple Music, YouTube, Spotify, or any third-party streaming service in any way. Use it at your own discretion.
>
> **Project Origin & Architecture:** Inspired by **BitChord** and built by open-source developers. I built the custom backend server, the **React** web UI, and the **React Native** mobile app to fill the UI and experience gaps found in existing music players—adding fluid visuals, cross-platform sync, and extra listening features. The backend handles authentication, manages 5-user party WebSocket connections, and acts as a real-time bridge between web and mobile clients.



## ⚖️ Disclaimer & Legal Notice

This project is an independent, community-driven third-party audio player and real-time listening client. It is not associated with Apple Inc., Google LLC, Spotify AB, or any of their parent companies or subsidiaries.

* **No Media Hosting:** This application does not host, upload, distribute, or store copyrighted music files on its servers. It operates strictly as a client-side interface to play user-provided local audio files or stream media directly via public, open, or user-authenticated third-party APIs.
  
  
* **Fair Use & API Usage:** This software is created solely for personal research, educational, and fair-use purposes. Each user is entirely responsible for ensuring their usage—including creating or joining 5-user synchronized party rooms—complies with their local copyright laws and the Terms of Service of any connected media provider.
* **Real-Time Party Rooms & Client Bridge:** Party sync rooms are peer-coordinated sessions limited to 5 concurrent listeners across web and mobile clients. Room hosts and participants are solely responsible for the streams or local audio metadata shared within a session.
* **No DRM Bypass or Ad-Blocking Guarantee:** While this player focuses on providing a clean, Apple Music-inspired listening interface with time-synced lyrics, it does not bypass Digital Rights Management (DRM) nor guarantee modifications to commercial third-party platform conditions.
* **Copyleft & Open Source:** This project is free software distributed under the **GNU General Public License v3.0 (GPLv3)**. The license does not forbid others from selling or redistributing copies, provided that any distribution includes the Corresponding Source code under the exact same license.

---

## Browser-Side InnerTube Architecture (AWS UI Migration)

InnerTube search/query requests are executed **directly from the user's browser** (`src/services/innertubeClient.js`) so traffic originates from client IPs rather than AWS data-center IPs. The backend `server` repo **must not** proxy InnerTube search requests.

### Environment Variables (`.env`)
- `VITE_INNERTUBE_BASE_URL` — Direct InnerTube endpoint (default: `https://music.youtube.com/youtubei/v1`)
- `VITE_INNERTUBE_API_KEY` — Optional InnerTube API key override
- `VITE_API_BASE_URL` — Backend REST API base URL for auth, playlists, and search history (`/api/search-history`)
- `VITE_WS_URL` — Backend WebSocket URL for real-time `search_history:*` and party/device sync events

### Running Against the `Server` Repo
1. Copy `.env.example` to `.env` and point `VITE_API_BASE_URL` / `VITE_WS_URL` to your backend server.
2. Start the frontend: `npm install && npm run dev`
3. Run unit tests: `npm test`
4. Production build: `npm run build`

---

## ✨ Core Features

* **Apple Music-Inspired Fluid UI (Web & Mobile):** Dynamic mesh gradients extracted from album artwork paired with frosted-glass blur surfaces, fluid transitions, and refined typography across both React and React Native.
* **Real-Time Synced Lyrics (60fps):** Frame-accurate `.lrc` timestamp parsing and smooth auto-scrolling that highlights active lines in sync with playback.
* **5-User Cross-Client Party Sync:** Low-latency WebSocket rooms capped at 5 listeners, bridging React web clients and React Native mobile clients with server-offset clock synchronization so everyone hears the exact same beat.
* **Unified Auth & Shared Queue:** Centralized authentication and collaborative queue management allowing room members on any device to add tracks, reorder upcoming songs, and control playback state together.

---

## 🛠️ Tech Stack Overview

| Layer | Technologies |
| :--- | :--- |
| **Web Frontend** | React, Tailwind CSS, gsap ,
| **Mobile App** | React Native, Expo / Native Audio Modules, Reanimated |
| **Sync & Bridge Server** | Node.js, WebSockets (Socket.io / `ws`), JWT Authentication |
| **Audio & Lyrics Engine** | HTML5 `<audio>` / Native Track Player, `requestAnimationFrame` `.lrc` Sync Engine |
| **Room & Session Store** | Redis / In-Memory Room Store (Max 5 concurrent clients per room) |

---

## 🚀 Getting Started

```bash
# 1. Clone the repository
git clone https://github.com/niteshxedev-byte/music_app_ui.git
cd music_app_ui

# 2. Install dependencies
npm install

# 3. Start the backend bridge & web client
npm run dev
```

---

## 📄 License

Licensed under the **GPLv3**. See `LICENSE` for full terms and conditions.

# music_app_ui
