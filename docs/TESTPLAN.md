# Betatest

Auf einer Testinstallation mit virtuellen Beispieldaten durchführen. Core-Version, Browser, Geräteklasse und Ergebnis je Schritt erfassen.

- [ ] Installation über das Release-ZIP und separat über HACS. Nach Neustart ist die Integration auffindbar und hat ein Icon.
- [ ] Einrichten, erneutes Hinzufügen verhindern, Admin-Panel öffnen. Im nicht administrativen Konto fehlen Panel und Zugriff auf beide WebSocket-Befehle.
- [ ] Im Demo-Browser 16 GiB → www 6 GiB → Kameras 4 GiB prüfen. Auf Desktop und Touchscreen ausprobieren.
- [ ] In Home Assistant zwei Ordner mit unterschiedlich großen, vollständig geschriebenen Testdateien vergleichen. Leere Ordner über die Liste öffnen.
- [ ] Suche, Kategorien, Zurück, Pfad und erneuten Scan testen. Unterordner bleibt beim Neuladen per Scan ausgewählt.
- [ ] Verzeichnis mit mehr als 4.000 Einträgen prüfen. Fehlende Berechtigungen und Teilergebnisse müssen erkennbar sein.
- [ ] Von Version 1.0.0 aktualisieren. Entfernen und erneut hinzufügen. Protokolle auf Fehler prüfen.

Lokale Entwicklerprüfungen im Repository-Stamm mit Python 3.12+ auf Linux und Node.js 22+ ausführen.

```sh
python tests/verify.py
node tests/panel.cjs
```

Der Python-Test führt Scanner und isolierte Handler ohne HA-Dekoratoren aus. Der JavaScript-Test simuliert DOM und Klickereignisse. Berechtigungen und Touch-Bedienung benötigen einen echten Integrationstest.
