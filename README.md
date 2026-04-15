# Compare

A desktop text-comparison tool for macOS. Diff two or more files side-by-side, see line and cell-level changes, and merge between panels. Includes a table view that renders TSV/CSV (or anything pasted from a spreadsheet) as an editable grid.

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


## Usage

- **Input mode** — paste or drag-drop files into each panel. Add more panels with `+ Add Panel`.
- **Diff mode** — switch to see what differs. Side-by-side or unified.
- **Table mode** — toggle `Table` to render the panels as a grid. Useful for spreadsheet data: cells are editable, and the diff highlights individual changed cells.
- Save with `⌘S`, save-as with `⇧⌘S`.
