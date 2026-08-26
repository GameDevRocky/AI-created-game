# Hidden in Plain Sight

A browser-based word search where found words gradually reveal a silhouette.

## Run it

No packages or installation are required. Start the included server:

```sh
npm start
```

Then open `http://localhost:3000`.

## Create puzzles

Place PNG, JPG, WebP, or SVG images in the `puzzles/` folder and refresh the page. The server discovers them automatically. The generator treats dark pixels as the silhouette and light or transparent pixels as the background, then places words horizontally, vertically, and diagonally inside the dark region.

The image filename (without its extension) is the accepted picture answer. For example, `hot_air_balloon.png` has the answer `hot air balloon`.

For best results, use a high-contrast black silhouette centered on a white or transparent background. Broad, filled shapes work better than very thin line art.
