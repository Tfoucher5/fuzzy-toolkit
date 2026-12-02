# README demo GIF

`.github/demo.gif` is recorded from `demo.html`, which runs the real `search()` from `dist/` on every keystroke. Not shipped to npm.

```sh
npm run build
python3 -m http.server 8765 &        # from the repository root
cp .github/demo/demo.html demo.html  # served next to dist/
cd .github/demo && mkdir -p frames && node record.cjs
ffmpeg -framerate 10 -i frames/%04d.png -vf "split[a][b];[a]palettegen=max_colors=64:stats_mode=diff[p];[b][p]paletteuse=dither=none" -loop 0 ../demo.gif
rm -r frames ../../demo.html
```
