# Afterimage

![A butterfly dissolving into pixels](public/og-image.png)

Run the motion illusion editor on your own computer with Node.js 22.13 or newer.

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

On [OpenShip](https://openship.io/docs/guides/persistent-storage), keep one running instance and mount the app's `data` directory as persistent storage. The checked-in `openship.json` declares this volume. The database is `data/messages.sqlite`. Mount the directory so SQLite can also write its journal files. Use `DATA_DIR` to select a different persistent directory when self-hosting. Keep it outside `public` and `dist`.

Use an HTTPS root domain and set `SITE_URL` to override the default `https://motion.opsh.io`. The Node server serves the social preview at `/site` from `public/og-image.png` or its built copy. The editor can run statically, but sharing and link playback require this server.

## Message links

Open Text or Shape and select Share. Copy the link or use the device share sheet. The link opens a separate player without editor controls. Uploads stay in the editor and can be exported as video.

The sender's browser renders the words to a binary mask, encrypts the mask and visual settings with AES-GCM, and uploads the encrypted data. SQLite stores a key digest, ciphertext, expiry time, and a hash of a separate deletion secret. Links expire after seven days. The sender can delete the current link in the Share dialog while the editor session is open. Deletion and expiry stop new loads. They cannot erase a copy already received.

The URL path carries the decryption key. Treat the full link as private. Anyone who gets it, including systems that log request paths, can read the message. A paused frame hides the words, but a video recording or access to the browser's animation data can reveal them. Avoid sensitive information.

Run `npm test` to exercise sharing, server restarts, expiry, and deletion with a temporary database.

## Credits

The project includes [Geist](public/fonts/geist-license.txt), [Geist Mono](public/fonts/geist-mono-license.txt), and [mp4-muxer](public/lib/mp4-muxer-license.txt).
