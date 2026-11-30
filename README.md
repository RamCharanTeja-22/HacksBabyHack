# DEFRAG.404

An error page for the 404 Hackathon (haX.baby, November 2026), built in the **Old Computer** world.

Ask the site for a page that doesn't exist and you land in front of a 1991 PC. It boots, looks for the file, and reports it missing. The file isn't gone, though. It's fragmented, and its letters are scattered across the disk. Press **D** and the machine runs a defrag. When it finishes, the letters have lined up into the page you were most likely looking for.

**Live site: https://hacksbabyhack.vercel.app**  ·  try a missing page: https://hacksbabyhack.vercel.app/deep/lost/page

## Contents

- [Project story](#project-story)
- [What the 404 page does](#what-the-404-page-does)
- [Stack](#stack)
- [How the 404 routing works](#how-the-404-routing-works)
- [Run it locally](#run-it-locally)
- [Testing](#testing)
- [Deploy](#deploy)
- [Accessibility](#accessibility)
- [Project structure](#project-structure)
- [AI disclosure](#ai-disclosure)
- [Credits](#credits)

## Project story

**World.** Old Computer. The whole site is drawn as a CRT monitor sitting on a desk in a dark room. Inside the screen it's a DOS-era system, with a menu bar at the top, a function-key bar at the bottom, 8.3 file names and an amber phosphor display.

**What the lost destination represents.** On old hard disks, a file that had been moved around a lot ended up in pieces, spread over the disk. The data was still there, it just wasn't in one place. We liked that as a way to think about a broken link: the page you wanted probably still exists, it's just not where the address says. So instead of a dead end, the 404 page is a repair job. The disk map shows the missing page's letters scattered between used and broken sectors, and the defrag puts them back in order.

**How we built it.** Plain HTML, CSS and JavaScript, with no framework or build step. We started from a visual design (the palette, the components and the seven screens), then built the room, the monitor and the motion around it. The hard disk is an SVG drawn in code. The music and sound effects are synthesised in the browser with the Web Audio API. The page guesses the intended address by comparing it with the real pages using edit distance.

## What the 404 page does

1. **Boot.** On the first visit in a tab, the camera starts pulled back on the desk. The monitor powers on and the view pushes into the screen. A BIOS self-test follows and ends with `OPENING C:\DEEP\LOST\PAGE.HTM ... NOT FOUND`. Esc skips both.
2. **Error.** The requested address is shown as a DOS path (`/my-long-page` becomes `C:\MY-LON~1.HTM`). There's a plain-language explanation, Home and Back buttons, a spinning hard disk, and a disk map with the page's letters scattered across it.
3. **Defrag.** Press D. The disk's read arm sweeps across the platter, the map is compacted cluster by cluster, and each letter flies to its slot.
4. **Recovered.** The letters spell the closest real page (`/ARCHIVE`, `/ABOUT` or `/HOME`). Enter opens it. Every other real page is listed underneath.

Typos are handled: `/abuot` rebuilds `/about` and `/archiv` rebuilds `/archive`. Addresses that match a file name, like `/credits`, open that file in the archive. If nothing is close, the page is filed in the archive as `PAGE.HTM`, next to a list of the pages that do exist.

Smaller things:

- One red sector on the disk can never be moved by the defrag. Clicking it opens a hidden file.
- The browser keeps a local log of every missing address you've visited. After a few, the BIOS starts warning about it and the disk gets more fragmented. The log is never sent anywhere.
- The home page has a working command prompt (`HELP`, `DIR`, `CD`, `TYPE`, `UNDELETE`, `DEFRAG`, `VER` and a few others).
- **M** plays "Lost Sectors", a short chiptune loop written for the site. It keeps playing as you move between pages.
- After 75 seconds without input, a screensaver starts on the monitor.
- The power button on the monitor (or **P**, or `REBOOT` in the prompt) restarts the machine and replays the opening cinematic. Adding `?intro` to any address plays it too.
- After the first visit, a service worker lets the site work offline.

## Stack

- HTML, CSS and JavaScript (ES modules), no framework and no build step
- SVG for the hard disk, and the Web Audio API for music and sound
- A service worker for offline use
- Hosted as static files on Vercel. Any static host that serves `404.html` works.
- Python 3 for the local dev server only

The code, styles and font come to about 190 KB uncompressed, plus an 800 KB trailer video on the home page. The site makes no third-party requests.

## How the 404 routing works

`404.html` sits at the root of the project. Vercel, Netlify, GitHub Pages and Cloudflare Pages all serve that file for any path that doesn't match a real file, and they send it with a **404 status**. Nothing redirects and there is no catch-all route that could return 200.

The JavaScript on the page reads `location.pathname` to build the story. It has no effect on the status code.

Every asset is linked with an absolute path (`/assets/...`), so the page also renders correctly on nested addresses like `/a/b/c`.

## Run it locally

Requires Python 3. No packages to install.

```bash
python tools/serve.py
```

Then open http://localhost:4040. The dev server behaves like the production host: real pages return 200, and anything else returns `404.html` with a 404 status.

While working on a screen, you can add `?screen=error`, `?screen=defrag` or `?screen=recovered` to any missing address to jump straight to it. The intro plays once per browser tab, so open a new tab to see it again.

## Testing

**Status codes.** These should print `404`, `404`, `404` and then `200`, `200`, `200`:

```bash
for p in /ghost /deep/lost/page /a/b/c / /archive /about; do
  curl -s -o /dev/null -w "%{http_code}  $p\n" https://hacksbabyhack.vercel.app$p
done
```

`curl -I https://hacksbabyhack.vercel.app/anything-made-up` should show `HTTP/2 404` (or `HTTP/1.1 404 Not Found`, depending on your curl) in its first line.

**In the browser:**

1. Open DevTools, go to Network, filter by **Doc** and tick **Disable cache**.
2. Load `/ghost`, then `/deep/lost/page`. Both document requests should show status 404.
3. Check that the Console has no errors. Chrome logs one line saying the page itself returned 404. That's the status we want, not a script error.
4. Open a missing address in a brand-new tab and press **Back**. With no history, it should take you home.
5. Without touching the mouse, use Tab, Enter, Esc and the letter keys to go from the 404 page through the defrag to the recovered page and on to the home page.
6. Turn on reduced motion (Windows: Settings → Accessibility → Visual effects → Animation effects off; macOS: Accessibility → Display → Reduce motion) and reload. There's no intro or boot, and D goes straight to the result.
7. In DevTools' device toolbar, try a 360px-wide phone. The key bar becomes a bottom tab bar, and the disk moves to the top during the defrag.
8. Press **M** for music, then change pages. It should carry on from the same point in the song. (Firefox and Safari may wait for your first key press or tap before resuming.)

## Deploy

On Vercel, import the GitHub repository and choose the **Other** framework preset. Leave the build command empty and keep the output directory as the project root. No `vercel.json` is needed.

On Netlify, the settings are the same: no build command, and publish the project root.

After deploying, run the status-code checks above against the live address.

## Accessibility

- Every control is a real `button` or `a` element. The main action buttons are at least 44px tall, and the smallest controls (the menu-bar toggles) are 30px.
- Every action has a keyboard shortcut. The key is printed on its button and in the bottom bar, and **?** lists them all.
- When the screen changes, focus moves to the new heading. Progress and results are announced through a polite live region. The disk map has a text description, and the decorative room is hidden from screen readers.
- With `prefers-reduced-motion`, the intro, the boot and the defrag animation are skipped, the motion reels start paused, and the defrag goes straight to its result.
- Music and sound effects are off until you turn them on. Their toggles stay visible in the menu bar.
- Amber text on the charcoal background has a contrast ratio of about 13:1. Green is about 15:1.
- Without JavaScript, the 404 page still explains what happened and links home.

## Project structure

```
404.html               the error page, served for every missing route
index.html             home page
archive/index.html     file browser
about/index.html       about page
assets/css/defrag.css  all styles
assets/js/core.js      shared: intro, page transitions, keys, help, sound, screensaver
assets/js/notfound.js  the 404 page: boot, error, defrag, recovered
assets/js/hdd.js       the animated hard disk
assets/js/music.js     the chiptune
assets/js/home.js      home page
assets/js/archive.js   archive page
assets/js/about.js     about page
assets/fonts/          VT323, self-hosted
assets/video/          trailer for the home page (a screen recording of this site)
sw.js                  service worker
tools/serve.py         local dev server
```

## AI disclosure

- **Claude Code (Anthropic)** helped write and test the HTML, CSS and JavaScript, including the hard-disk animation, the music engine and the address matching. It also helped draft this README.
- **Claude Design (Anthropic)** was used to produce the starting visual design: the colour palette, the components and the screen layouts.

We chose the world and the concept, made the design decisions, and reviewed and tested the result.

## Credits

- [VT323](https://fonts.google.com/specimen/VT323) by Peter Hull, under the SIL Open Font License 1.1.
- No other third-party code, images, audio or video. The music, sound effects, hard disk, room and animations are made in code for this project.
- The trailer on the home page is an 18-second screen recording of this site, encoded with FFmpeg.
