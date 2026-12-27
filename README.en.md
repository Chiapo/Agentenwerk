# Agentenwerk

[Deutsch](README.md) | **English**

A Windows app that shows what your Claude Code agents are doing right now. As a retro factory, seen through an old CRT television. "Agentenwerk" is German for "agent works", as in steelworks.

![Agentenwerk with sample data](vorschau/agentenwerk-en.jpg)

## What you see

- **Steel beam:** a project
- **Floor:** a Claude Code session
- **Big robot:** the main agent
- **Small robots:** subagents. They arrive by pneumatic tube, work at the matching station and hand their result to the main agent.
- **Stations:** archive (reading), workbench (writing), machine (commands), radio room (web)
- **Blinking red:** Claude is waiting for your answer or approval
- **Green:** Claude is done, your turn
- **Shutter at the bottom:** an idle session

## Controls

| Action | Effect |
|---|---|
| Click a title sign, a shutter or a red notice | opens the chat in the Claude app |
| Click a robot | the camera follows it, `Esc` resets the camera |
| Mouse wheel | scrolls through the floors |
| Right click | settings, for example language, always on top or start with Windows |
| `C` | CRT effect strong, light or off |
| `F11` | full screen |

The app follows your Windows language: German on German systems, English everywhere else. You can change it in the settings.

## Getting started

You need Windows and [Node.js](https://nodejs.org).

```powershell
cd app
npm install
node node_modules/electron/install.js
npm start
```

With made-up sample data instead of real sessions:

```powershell
npm start -- --demo=viel
```

Run the tests with `npm test`. `npm run bauen` builds an installer, you will find it at `app/dist/Agentenwerk-Setup.exe`.

## Privacy

- The app only reads the local folder `~/.claude` and changes nothing there.
- It sends nothing to the internet.
- It does not show chat texts, command lines or search terms.
- It does show project names, session titles, file names and short descriptions of commands. Keep that in mind when you share your screen.

## Good to know

- The data format of Claude Code is not officially documented. An update may require changes here.
- Cloud sessions do not show up, only sessions on this PC.
- Terminal sessions are shown, but a click cannot open them.
- The code and its comments are in German.
- Agentenwerk is a private project and is not affiliated with Anthropic.

## License

[MIT](LICENSE)
