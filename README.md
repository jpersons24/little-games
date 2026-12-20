# Little Games

A home-screen web app for a toddler's iPad. It opens full screen, works offline, and has a home screen of big picture tiles: Basketball, Soccer and Diving.

In both games the swipe's direction matters. A fairly straight swipe up scores. A crooked one hits the rim or post, or goes wide, and a tap rolls short. In Soccer, a friendly goalie wanders and sometimes catches the ball. In Diving, a longer swipe means more flips. A straight swipe is a clean dive (a point), a crooked one is a belly flop, and a tap is a cannonball. Misses get a silly "whoops" sound, never a sad one.

## Put it online (GitHub Pages, free)

1. Create a new GitHub repo, e.g. `little-games`, and push everything in this folder to it.
2. In the repo, go to **Settings → Pages**, set **Source** to "Deploy from a branch", choose `main` and `/ (root)`, and save.
3. After a minute it's live at `https://<your-username>.github.io/little-games/`.

Any static host works (Netlify, Cloudflare Pages, etc.). It needs HTTPS for offline support. All paths are relative, so it works in a subfolder.

## Install on the iPad

1. Open the link in **Safari**. It has to be Safari, not Chrome.
2. Tap **Share → Add to Home Screen → Add**.
3. Open it once from the new icon while online, so it saves everything for offline use.

No Apple ID or app store is involved.

## How to use it

- Home screen: tap a tile to open a game.
- In a game: **hold** the house button (top left) for about a second to go back. A quick tap does nothing, so little hands don't exit by accident.
- To lock her inside the app: Settings → Accessibility → **Guided Access**, then triple-click the side or home button while the app is open.
- If there's no sound, check the iPad's silent mode. Web audio follows it.

## Layout

```
index.html              home screen (built from games.js)
games.js                the list of games, the one place to register a new game
sw.js                   offline support (bump CACHE_VERSION after changes)
manifest.webmanifest    app name, icon, full-screen setting
shared/app.css          full-screen and no-zoom rules, home button styles
shared/app.js           offline registration, zoom blocking, hold-to-go-home button
shared/fx.js            sounds, confetti, stars, score pop, swipe reading (used by games)
icons/                  home-screen icons
games/hoops/            Basketball game
games/soccer/           Soccer game
games/diving/           Diving game
```

## Adding a game (e.g. a drawing pad)

1. Create `games/drawing/` with an `index.html`, using `games/hoops/index.html` as a template. Keep these lines so it gets the shared styles, the home button and the effects:
   ```html
   <link rel="stylesheet" href="../../shared/app.css">
   <script src="../../shared/app.js" data-home></script>
   <script src="../../shared/fx.js"></script>
   ```
2. Add a `thumb.svg` (the picture on the tile).
3. Add an entry to `games.js` (there's a commented-out example).
4. Bump `CACHE_VERSION` in `sw.js`, then push.

## Making it easier or harder

The numbers at the top of `games/hoops/hoops.js` (`AIM_SWISH`, `AIM_RIM`, `MIN_POWER`) and `games/soccer/soccer.js` (`AIM_REACH`, `GOALIE_RANGE`, `GOALIE_SPEED`, `MIN_POWER`), and `games/diving/diving.js` (`AIM_CLEAN`, `MIN_POWER`) control how forgiving each game is. Raise `AIM_SWISH` or lower `AIM_REACH` to make scoring easier.

## Updates

After you push changes, the iPad picks them up in the background the next time the app is opened online. It shows them on the launch after that.
