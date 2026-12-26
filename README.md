# KEELBORNE

A free 3D open-world flying game that runs in your browser. Build your own powered armor, launch over a harbor city and fight the machine that is rebuilding it.

**Play: https://cmsjfushc.github.io/KeelBorne/**

![Flying over Port Meridian](cover.jpg)

For computers with a graphics card, a keyboard and a mouse. It does not run on phones. Progress is saved in your browser.

## Updating the site

`index.html` at the top of this repo is the built game. The code is in `source/`.

```sh
cd source
npm install
npm run dev                      # play while editing
npx vite build --mode single     # build
cp dist-single/index.html ../index.html
```

Push to `main` and GitHub Pages updates the site.

Third-party models and textures are listed in [CREDITS.md](CREDITS.md).
