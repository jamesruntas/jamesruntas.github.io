---
title: "Plex Alternative Iteration 2: Meet Harbor"
date: "2026-12-29"
excerpt: "The Plex alternative has a name, a working iPhone app you can use away from home, and a Google Takeout import that no longer needs GPTH."
tags: ["Harbor", "Go", "React Native", "Self-Hosted"]
---

Back in March I wrote about building a free Plex alternative that installs like Plex. It's now called **Harbor**: a Windows app that serves your photos, videos and movies from your own PC, plus an iPhone app to go with it. After a quiet stretch since the spring, it got two big days of work on December 28 and 29.

## December 28: the foundations

- **Google Takeout without GPTH.** My original plan leaned on GPTH, but it doesn't recognize Google's newer metadata file names and drops photos that only exist in albums. Harbor now reads Google's files directly, and compares photos by their contents instead of their names, so duplicates get skipped and different photos with the same name are both kept.
- **Automatic iPhone uploads.** Pair with a QR code, and the app sends anything new to the PC over home Wi-Fi while it's open.
- **A redesigned iPhone app.** The whole library is one grid. Pinch from 2 to 8 columns, grouped by day, month or year.
- **Movies and TV.** Harbor sorts a folder into shows, seasons and movies. iPhones can't play MKV or AVI files, so it repackages or converts them for the phone and leaves the originals alone.

## December 29: making it nicer to use

- **Favourites and albums.** They're shared between the PC and the iPhone, and deleting an album keeps its photos.
- **Access from anywhere.** The app tries home Wi-Fi first, then Tailscale. I had built Tailscale into Harbor itself, but switched to using the regular Tailscale app, which is simpler. There's no router setup, and nothing is open to the internet.
- **Faster videos.** Original iPhone videos are heavy and slow to start over a network. Harbor now makes lighter copies in the background for watching on the phone, and keeps the originals untouched.

## My favourite bug

iPhone HEIC photos are stored as a grid of tiles. Harbor was making thumbnails from just one of them, so each preview showed only a corner of the photo.

## What's left

The installer isn't finished, which matters when the whole pitch is "installs like Plex". Background uploads need an Apple Developer account, and search and iCloud import are still on the list.

The code is on GitHub: [Harbor for Windows](https://github.com/jamesruntas/harbor) and [Harbor for iPhone](https://github.com/jamesruntas/harborapp).
