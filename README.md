# Agentenwerk

**Deutsch** | [English](README.en.md)

Eine Windows-App, die zeigt, was deine Claude-Code-Agents gerade tun. Als Retro-Fabrik, gesehen durch einen alten Röhrenfernseher.

![Agentenwerk mit Beispieldaten](vorschau/agentenwerk.jpg)

## Was du siehst

- **Stahlträger:** ein Projekt
- **Stockwerk:** eine Sitzung in Claude Code
- **Großer Roboter:** der Hauptagent
- **Kleine Roboter:** Subagents. Sie kommen per Rohrpost, arbeiten an der passenden Station und bringen ihr Ergebnis zum Hauptagent.
- **Stationen:** Archiv (lesen), Werkbank (schreiben), Maschine (Befehle), Funkraum (Netz)
- **Rot blinkend:** Claude wartet auf deine Antwort oder Freigabe
- **Grün:** Claude ist fertig, du bist dran
- **Rolltor ganz unten:** ruhende Sitzung

## Bedienung

| Aktion | Wirkung |
|---|---|
| Klick auf Titelschild, Rolltor oder roten Hinweis | öffnet den Chat in der Claude-App |
| Klick auf einen Roboter | Kamera folgt ihm, `Esc` löst sie |
| Mausrad | durch die Stockwerke scrollen |
| Rechtsklick | Einstellungen, zum Beispiel Sprache, immer im Vordergrund oder Autostart |
| `C` | Röhreneffekt stark, leicht oder aus |
| `F11` | Vollbild |

Die App folgt der Sprache von Windows: Deutsch auf deutschen Systemen, sonst Englisch. In den Einstellungen kannst du das ändern.

## Installieren

1. [Agentenwerk-Setup.exe herunterladen](https://github.com/Chiapo/Agentenwerk/releases/latest/download/Agentenwerk-Setup.exe) (146 MB, für Windows 10 und 11 mit 64 Bit)
2. Doppelklick, dann „Installieren“. Administratorrechte sind nicht nötig.

Die Datei ist nicht signiert, deshalb warnt Windows vermutlich beim Start. Über „Weitere Informationen“ und „Trotzdem ausführen“ geht es weiter. Wenn du das nicht möchtest, kannst du die App auch selbst bauen. Die Prüfsumme steht beim [Release](https://github.com/Chiapo/Agentenwerk/releases/latest).

Entfernen geht wie bei jedem anderen Programm über die Windows-Einstellungen.

## Selbst bauen

Du brauchst Windows und [Node.js](https://nodejs.org).

```powershell
cd app
npm install
node node_modules/electron/install.js
npm start
```

Mit erfundenen Beispieldaten statt echter Sitzungen:

```powershell
npm start -- --demo=viel
```

Tests laufen mit `npm test`. Eine Setup-Datei baut `npm run bauen`, sie liegt danach unter `app/dist/Agentenwerk-Setup.exe`.

## Datenschutz

- Die App liest nur den lokalen Ordner `~/.claude` und ändert dort nichts.
- Sie sendet nichts ins Netz.
- Chat-Texte, Befehlszeilen und Suchbegriffe zeigt sie nicht.
- Projektnamen, Sitzungstitel, Dateinamen und kurze Beschreibungen von Befehlen zeigt sie schon. Denk daran, wenn du deinen Bildschirm teilst.

## Gut zu wissen

- Das Datenformat von Claude Code ist nicht offiziell dokumentiert. Nach einem Update kann eine Anpassung nötig sein.
- Cloud-Sitzungen tauchen nicht auf, nur Sitzungen auf diesem PC.
- Sitzungen im Terminal werden angezeigt, lassen sich aber nicht per Klick öffnen.
- Agentenwerk ist ein privates Projekt und hat nichts mit Anthropic zu tun.

## Lizenz

[MIT](LICENSE)
