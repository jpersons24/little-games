/*
  The list of games shown on the home screen.

  To add a game:
    1. Make a folder under games/, e.g. games/drawing/, with an index.html
       (copy games/hoops/index.html as a starting point).
    2. Add an entry below. "files" lists everything in that folder so it
       works offline.
    3. Bump CACHE_VERSION in sw.js.

  This file is loaded by the home page AND by the service worker,
  so keep it plain JavaScript (no import/export).
*/
self.GAMES = [
  {
    id: 'hoops',
    name: 'Basketball',
    color: '#f08a4b',
    dir: 'games/hoops/',
    files: ['', 'index.html', 'hoops.js', 'thumb.svg'],
  },
  {
    id: 'soccer',
    name: 'Soccer',
    color: '#5cbf5a',
    dir: 'games/soccer/',
    files: ['', 'index.html', 'soccer.js', 'thumb.svg'],
  },
  {
    id: 'diving',
    name: 'Diving',
    color: '#2a9fd0',
    dir: 'games/diving/',
    files: ['', 'index.html', 'diving.js', 'thumb.svg'],
  },
  // {
  //   id: 'drawing',
  //   name: 'Drawing',
  //   color: '#b15eff',
  //   dir: 'games/drawing/',
  //   files: ['', 'index.html', 'drawing.js', 'thumb.svg'],
  // },
];
