# Afterimage

![A butterfly dissolving into pixels](public/og-image.png)

Run the motion illusion editor on your own computer with Node.js 18 or newer.

```sh
npm run dev
```

Open [localhost:5173](http://localhost:5173). Stop the server with Ctrl+C in its terminal. To use another port, run `PORT=5174 npm run dev`.

The development server listens on the loopback interface. All scripts, fonts and video encoding run locally. There are no packages to install and no build step for development. Uploaded images and videos stay in your browser.

Edit the files in `public/` and refresh the browser. The motion algorithm is in `public/motion.js`, editor controls in `public/app.js`, and video encoding in `public/export.js`.

Use Space for playback, R to reveal the source and F for fullscreen.

Switch between **Pixels** and **[Objects](http://localhost:5173/#objects)** above the player. In Objects, choose stickers, fruit, or confetti. Adjust object size or open Advanced to change how densely the objects overlap. The centers of whole objects determine which way they move, so there are no cut edges along the hidden shape.

In Pixels, open **Effect → Advanced** to choose a square, circle, diamond, or cross. Both modes work with the built-in shapes, text, and local images and videos. The pattern carries through to video exports and still captures.

## Deployment

For Node hosting, use `npm run build` followed by `npm start`. The production server listens on `0.0.0.0` at the host's `PORT` (default 5173) and accepts the public domain forwarded by a reverse proxy. It serves `dist/` after a build or `public/` on a fresh checkout without a build.

For static hosting, use `npm run build` as the build command and `dist` as the publish directory. No server process is required.

The build uses `SITE_URL` for absolute social image links and the canonical URL. Set it to the full public address, including a subfolder if applicable. When unset, the build checks for a hosting provider URL, then falls back to the public GitHub copy of the preview image. You can also serve `public/` directly with that fallback.

## Credits

The project includes [Geist](public/fonts/geist-license.txt), [Geist Mono](public/fonts/geist-mono-license.txt), and [mp4-muxer](public/lib/mp4-muxer-license.txt).
