# The Vine Music

**Stream. Discover. Download.**

A fast, dark-mode music discovery site built with pure HTML, CSS, and vanilla JavaScript. It discovers and streams tracks through the Audius API, and only exposes downloads when Audius explicitly marks a track as downloadable.

## Run locally

Open `index.html` in a modern browser or serve this folder with any static file server. No npm install, framework, build step, or API key is required.

## Features

- Responsive sidebar and mobile bottom navigation.
- Audius trending feed and live search.
- Native HTML5 audio playback, seeking, volume, shuffle, and track navigation.
- Favorites and download history stored locally (`thevine:favorites`, `thevine:downloads`).
- Download controls appear only for tracks with `downloadable === true`; all others are labeled Stream only.
- Artist attribution, Audius track links, and source badges.
- Jamendo integration is intentionally deferred. A commented placeholder explains the need for a client ID and the `audiodownload_allowed` permission flag.

## Music and permissions

Audius API hosts are discovered on startup and one host is selected for requests. Requests use `app_name=thevinemusic`. Download availability is governed by the API's permission flag; this site does not bypass restrictions.

## Production

Live URL: https://thevinemusic.vercel.app (update if Vercel assigns a different production domain).
