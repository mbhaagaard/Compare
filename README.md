# Compare

A desktop text-comparison tool for macOS. Diff two or more files side-by-side, see line and cell-level changes, and merge between panels. Includes a table view that renders TSV/CSV (or anything pasted from a spreadsheet) as an editable grid.

## Install (macOS)

1. Go to the [Releases page](https://github.com/mbhaagaard/Compare/releases) and download the DMG that matches your Mac:
   - `Compare-<version>-arm64.dmg` — Apple Silicon (M1/M2/M3/M4)
   - `Compare-<version>.dmg` — Intel
2. Open the DMG and drag **Compare.app** to your `Applications` folder.
3. **First launch — the app is not signed**, so macOS Gatekeeper will block it. Pick one of these:
   - **Right-click → Open** on Compare.app, then click *Open* in the warning dialog. You only need to do this once.
   - Or run this in Terminal to remove the quarantine flag:
     ```sh
     xattr -d com.apple.quarantine /Applications/Compare.app
     ```

If macOS still refuses to open the app ("damaged" message), it's the same Gatekeeper issue — the `xattr` command above clears it.

## Usage

- **Input mode** — paste or drag-drop files into each panel. Add more panels with `+ Add Panel`.
- **Diff mode** — switch to see what differs. Side-by-side or unified.
- **Table mode** — toggle `Table` to render the panels as a grid. Useful for spreadsheet data: cells are editable, and the diff highlights individual changed cells.
- Save with `⌘S`, save-as with `⇧⌘S`.

## Build from source

Requires Node 18+ and npm.

```sh
git clone https://github.com/mbhaagaard/Compare.git
cd Compare
npm install
npm run dev      # launch in development
npm run build    # bundle only (writes to out/)
npm run dist     # build the DMG (writes to release/)
```

`npm run dist` produces `release/Compare-<version>-arm64.dmg` and `release/Compare-<version>.dmg`.
