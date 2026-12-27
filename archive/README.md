# Archived tables

The regular server skips the ten folders recorded in [games.json](games.json) before importing any game. Their clients, route builders, engines, socket handlers and settings stay out of the active rooms. The source, tests and assets remain in their original folders so their history and internal paths survive. The party website keeps its name. Earlier play and art instructions are in the [game notes](game-notes.md).

To bring a table back permanently, remove its folder name from the list, run the tests and restart between sessions. New game folders remain discoverable by default.

To open an isolated local server for a particular archived game, use an explicit module selection. A one-off server in PowerShell can be started with the following commands.

```powershell
$env:GAME_MODULES = "pencils-down"
npm.cmd start
```

After stopping that server, run `Remove-Item Env:GAME_MODULES` to return to the usual lineup. A comma-separated selection can include active games too. Run `npm test` for all source tests, including the archive, or `npm test -- pencils-down` for a specific presentation.
