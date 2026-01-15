# UTC Time Converter

A Chrome/Arc extension that converts UTC times to your timezone with hover tooltips.

## Features

- Automatically finds UTC times on web pages
- Converts to your chosen timezone with timezone info
- Hover tooltips show converted time instantly
- Real-time settings updates without page reload
- Works with Chrome and Arc browsers

## Usage

1. The extension automatically scans pages for UTC times
2. UTC times are highlighted with a dotted blue underline
3. Hover over any highlighted time to see the converted time with timezone
4. Click the extension icon to change settings (auto-saves on change)

## Supported Formats

- `3:30 PM UTC` → `11:30 AM (America/New_York)`
- `9am UTC` → `5:00 AM (America/New_York)`
- `2 PM UTC` → `10:00 AM (America/New_York)`
- `2pm (UTC)` or `2pm [UTC]` → `10:00 AM (America/New_York)`
- `Tuesday 30 September at 3 PM UTC` → Highlights `3 PM UTC`
- `Check back 2 pm UTC for updates` → Highlights `2 pm UTC`

## Settings

- **Timezone**: Choose from Local, Eastern, Pacific, London, Tokyo, etc.
- **Time Format**: 12-hour (1:30 PM) or 24-hour (13:30) with optional seconds
- **Auto-save**: Settings save instantly when changed

## Development

- Pure JavaScript, no build process needed
- Edit `content.js` and reload extension
