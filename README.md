# Board Export Converter

> **Still being tested. Not released yet.** Please don't rely on it for now.

A browser extension that turns the JSON file you export from a Trello board into Excel or CSV. For Firefox, Edge and Chrome.

Free, with no account. Made by TRAQX Software. **Not connected to, or endorsed by, Trello or Atlassian.** Trello is a trademark of Atlassian.

![A board's cards in a spreadsheet](pictures/screenshot-1.png)

## How to use it

1. In Trello, open your board's menu and choose **Print, export, and share**, then **Export as JSON**. If it opens as a page of text, save it with Ctrl + S (⌘ + S on a Mac).
2. Click the extension's icon and open the converter.
3. Choose the file, pick Excel or CSV, and press Convert.

## What you get

**Excel:** one workbook with separate sheets for cards, checklists, comments (one on each row), attachments and lists, plus a page saying what was converted.

**CSV:** one row for each card, with its checklists, comments and attachment links in columns.

Both include labels, members, start and due dates, descriptions, locations and custom fields. You can leave archived cards out.

## What isn't in the file

- **Older comments on busy boards.** Trello puts only a board's last 1,000 actions in its JSON file. The converter compares the comments with Trello's own count on each card and tells you how many are missing.
- **Possibly whole cards, on very large boards.** The converter can't tell if any are missing. It reminds you to check when a file has 1,000 cards or more.
- **Other card activity,** such as moves, edits and votes.
- **The attachments themselves.** You get links. Links to files stored in Trello need you to be signed in.

## Good to know

- If the file doesn't explain a custom field's value, that value is left out and you are told how many were.
- Excel allows 32,767 characters in a cell. Longer text is cut on the Cards sheet, and you are told.
- In CSV files, text that begins with `=`, `+`, `-` or `@` gets a leading apostrophe, so a spreadsheet program won't run it as a formula.
- CSV files use commas. If your Excel expects semicolons, choose Excel instead.
- Dates are shown in your computer's time zone.

## Permissions

None. It can't read web pages and makes no network requests. See [PRIVACY.md](PRIVACY.md).

## Build and test

```
npm install
npm test                          # reading, Excel and CSV tests
npm run lint                      # Mozilla's checker
npm run build                     # makes the packages in dist/ (needs Python 3)
npm run test:browser -- firefox   # or chromium: converts a sample board in a real browser
```

The extension has no outside code: everything it runs is in `src/`, unminified.

## Help

[Open an issue](https://github.com/traqx-factory/board-export-converter/issues). Please don't post private board content there.
