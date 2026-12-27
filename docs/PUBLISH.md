# GitHub-Veröffentlichung vorbereiten

| Feld | Wert |
| --- | --- |
| Repository | Maverick3008/ha-speicherkarte |
| Standardbranch | main |
| Beschreibung | Interaktive Treemap für Home Assistant – lokale Speicherbelegung von Ordnern, Datenbanken und Logs im Admin-Panel. |
| Topics | home-assistant, home-assistant-custom-component, hacs, hacs-integration, treemap, disk-usage, storage |
| Social Preview | docs/cover.jpg |
| Lizenz | MIT |
| Tag | 1.1.0b1 |
| Release-Titel | Speicherkarte 1.1.0b1 · Erste GitHub-Beta |

1. Vor dem Veröffentlichen Namen, MIT-Lizenz und Sichtbarkeit bestätigen. Bei Umbenennung alle Vorkommen von Maverick3008/ha-speicherkarte anpassen. Für die Verteilung über HACS ein öffentliches Repository verwenden. Issues und private Sicherheitsmeldungen aktivieren.
2. Inhalt des Repository-Archivs einschließlich .github ins Stammverzeichnis übernehmen. Beschreibung, Topics und Social Preview auf GitHub setzen.
3. Unter Actions die drei Jobs von Validate prüfen. Keine Prüfungen überspringen. Den Testplan in docs/TESTPLAN.md auf einer Testinstallation durchführen und offene Einschränkungen im Release benennen.
4. Release-Entwurf für den geprüften Commit anlegen. Tag und Version im Manifest müssen übereinstimmen. Text aus docs/RELEASE.md übernehmen und Speicherkarte-1.1.0b1.zip als Anlage ergänzen. Bei Änderungen am Code das ZIP im Repository-Stamm mit dem folgenden Befehl neu erstellen.
5. Als **Pre-release** markieren, nicht als Latest. Nach Veröffentlichung die Beta-Auswahl in HACS als benutzerdefiniertes Repository prüfen. Die Aufnahme in den HACS-Standardkatalog ist ein eigener Vorgang.

```sh
zip -r Speicherkarte-1.1.0b1.zip custom_components/speicherkarte LICENSE -x '*/__pycache__/*' '*.pyc'
```

[HACS-Anforderungen](https://www.hacs.xyz/docs/publish/integration/) · [Home Assistant Manifest](https://developers.home-assistant.io/docs/creating_integration_manifest/) · [HACS-Prüfung](https://www.hacs.xyz/docs/publish/action/)
