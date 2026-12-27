![Speicherkarte – Speicherplatz in Home Assistant](docs/cover.jpg)

# Speicherkarte für Home Assistant

**1.2.0b1 · Vorabversion** · [English](docs/README.en.md) · [Änderungen](CHANGELOG.md) · [MIT](LICENSE)

## Speicher optimieren

**Speicher optimieren** startet eine lokale Prüfung von `/config`. Ein Scan löscht nichts. Für Tessera, ESPHome Builder und Music Assistant zeigt das Panel die zuletzt gemessene App-Größe sowie Links zu den Apps, soweit der Supervisor die Verzeichnisse meldet. Diese Größen geben keinen Aufschluss darüber, wie viel sich freigeben lässt.

- **Regenerierbare Caches** sind mindestens 30 Tage alte CPython-Dateien unter `custom_components/…/__pycache__` mit passender Python-Quelle. Bis zu 250 der größten Dateien lassen sich auswählen. Vor der endgültigen Löschung erscheinen Anzahl und Größe zur Bestätigung. Bei Bedarf erstellt Python den Cache erneut.
- **Manuell prüfen** zeigt bis zu 100 Hinweise auf alte rotierte Home-Assistant-Protokolle, temporäre Dateien, Archive und mögliche Medienkopien ab 10 MiB. Bei Medien werden Dateiname und Länge verglichen. Inhalte werden nicht gelesen. Für alle Hinweise gilt ein Mindestalter von 30 Tagen seit der letzten Änderung.
- **Geschützt** bleiben insbesondere Datenbanken, App-Verzeichnisse, Konfigurationen und Sicherungen. Die Prüfung überspringt versteckte Pfade bei der Auswahl. Die Integration folgt keinen symbolischen Links. Eine Auswahl ist zehn Minuten gültig und an den prüfenden Administrator gebunden. Eine neue manuelle Prüfung ersetzt die vorherige. Änderungen an einer Datei können dazu führen, dass sie übersprungen wird.
- **Wochenprüfung** ist optional und standardmäßig aus. Sie prüft nach jeweils sieben Tagen bei der nächsten stündlichen Kontrolle. Bei Funden erscheint ein Hinweis in Home Assistant. Sie löscht nie Dateien.

## Laufwerksansicht

Mit **Zur Karte** springst du zur Grafik. Sie passt sich der Fenstergröße an. Die Liste folgt darunter.

Die Karte startet mit dem **gesamten lokalen Laufwerk einschließlich freiem Platz**. Ein Doppelklick auf App-Daten öffnet die einzelnen Apps und, soweit vom Supervisor geliefert, deren Unterordner bis zur vierten Ebene. Nicht einzeln ausgewiesene Bytes erscheinen als Rest. Bei hinreichend übereinstimmenden Host-Werten wird eine Reserve über 0,2 GiB als Schätzung innerhalb von System gezeigt.

Die Übersicht zeigt Gesamtgröße, belegten und freien Platz des lokalen Datenlaufwerks. Öffne **App-Daten aufschlüsseln** für die größten App-Verzeichnisse. Der Supervisor liefert die Kategorien und, sofern verfügbar, die Unterordner. System ist der Rest einschließlich reserviertem Platz. Die Anzeige verwendet GiB (2³⁰ Byte). Netzwerkfreigaben sind kein Teil des lokalen Laufwerks.

Welche Dateien belegen den meisten Platz in `/config`? Speicherkarte zeigt Dateien und Ordner als farbige Rechtecke. Ein Ordner mit 4 GiB erhält doppelt so viel Fläche wie einer mit 2 GiB. Ein Doppelklick oder Doppeltipp öffnet die nächste Ebene oder zeigt bei Dateien Pfad, Größe und Anteil.

Die unabhängige Community-Integration arbeitet lokal und liest ausschließlich Metadaten. Sie benötigt weder ein Add-on noch einen externen Dienst. Das Panel ist deutschsprachig und nur für Administratoren sichtbar.

**Ausprobieren** · [Demo herunterladen](https://raw.githubusercontent.com/Maverick3008/ha-speicherkarte/main/docs/demo.html) und lokal im Browser öffnen. Die Beispieldaten enthalten 64 GiB, davon 16 GiB in Home Assistant. Öffne Home Assistant, `www` und dann `Kameras`, um von 16 über 6 auf 4 GiB zu zoomen.

## Installation

Zielumgebung ist Home Assistant OS ab Core 2026.3. Die Mindestversion orientiert sich an der Unterstützung lokaler Integrationsicons. Die Live-Kompatibilität muss im Betatest bestätigt werden. Die Beta ist kein offizieller Bestandteil von Home Assistant.

### Mit HACS

1. In HACS das Menü oben rechts öffnen und **Benutzerdefinierte Repositories** wählen.
2. `https://github.com/Maverick3008/ha-speicherkarte` als **Integration** hinzufügen.
3. **Speicherkarte** suchen. Beim Herunterladen die Vorabversionen einblenden und `1.2.0b1` auswählen. Falls nur der Hauptzweig angeboten wird, die manuelle Installation verwenden.
4. Home Assistant neu starten und die Einrichtung abschließen.

### Manuell

1. Den [Hauptzweig als ZIP](https://github.com/Maverick3008/ha-speicherkarte/archive/refs/heads/main.zip) herunterladen und entpacken.
2. Den entpackten Ordner `custom_components/speicherkarte` ins Konfigurationsverzeichnis kopieren. Der Zielpfad lautet üblicherweise `/config/custom_components/speicherkarte/manifest.json`.
3. Home Assistant neu starten.

### Einrichtung

Unter **Einstellungen → Geräte & Dienste → Integration hinzufügen** nach **Speicherkarte** suchen und bestätigen. Anschließend den gleichnamigen Eintrag in der Seitenleiste öffnen. Der erste Scan startet beim Öffnen. Es ist kein YAML-Eintrag erforderlich.

## Bedienung

| Aktion | Ergebnis |
| --- | --- |
| Rechteck auswählen | Name, belegte Größe und Anteil am aktuellen Ordner |
| Doppeltippen, doppelklicken oder „Öffnen“ wählen | Ordnerinhalt auf der gesamten Fläche |
| „Zurück“ oder einen Pfadteil wählen | Zur übergeordneten Ebene springen |
| Suchfeld verwenden | Liste der aktuellen Ebene filtern. Die Karte behält ihre Größenverhältnisse |
| Datenbanken, Protokolle oder Integrationen wählen | Bis zu zehn größte Treffer im Startbereich öffnen |
| „Neu scannen“ wählen | Daten neu einlesen und den aktuellen Pfad nach Möglichkeit behalten |

Je Ebene erscheinen die 500 größten Einträge mit belegten Blöcken einzeln. Weitere Einträge teilen sich eine Sammelfläche. Über die Liste erreichst du auch kleine und leere Ordner.

## Was wird gezählt?

Die Auswahl enthält das Konfigurationsverzeichnis sowie lesbare Bereiche aus `/media`, `/share`, `/backup` und `/ssl`. Die Summe der Ordneranalyse bezieht sich jeweils auf **einen Startbereich**. Sie ist kein Maß für die Belegung der gesamten VM. Proxmox, andere VMs, externe Datenbanken und Inhalte der App-Dateien werden nicht separat abgefragt.

- Gezählt werden zugewiesene Dateiblöcke in binären Einheiten. Hardlinks zählen einmal je Scan. Symlinks, Spezialdateien und untergeordnete Dateisysteme mit anderer Gerätekennung werden übersprungen.
- Ordner-Metadaten, Kompression und gemeinsam genutzte Blöcke können Abweichungen zur Systemanzeige erklären. Ein Scan ist keine atomare Momentaufnahme.
- Die Dateiendungen bestimmen die Gruppen für SQLite und Logs. Die Gruppe Integrationen zeigt direkte Unterordner von `custom_components` ohne `__pycache__`. Gruppen können sich überschneiden.
- Nach etwa 45 Sekunden oder 200.000 Einträgen erscheint ein Teilergebnis. Langsame Dateisystemzugriffe können länger dauern. Jenseits von 96 Ordnerebenen und bei Lesefehlern fehlen Daten in den Summen.
- Der letzte Scan bleibt im Arbeitsspeicher und wird bis zu fünf Minuten wiederverwendet. Manuelle Scans haben zwei Sekunden Mindestabstand. Große Bäume können auch den Browser belasten.

## Datenschutz und Fehlerbehebung

Dateinamen, Pfade und Größen gelangen über die Home-Assistant-Verbindung in den Browser des Administrators. Die Integration liest keine Dateiinhalte und entfernt ausschließlich ausgewählte, bestätigte Python-Cachedateien. Screenshots können vertrauliche Namen enthalten. Bitte vor dem Teilen schwärzen.

**Panel fehlt?** Adminrechte prüfen, Browser neu laden und unter Einstellungen → System → Protokolle nach `speicherkarte` suchen.

**Ordner fehlt?** Prüfen, ob Home Assistant Core den Ordner lesen kann. Sichtbarkeit im Terminal einer anderen App reicht nicht aus.

**Update von 1.0.0** · Den Integrationsordner ersetzen, neu starten und die Oberfläche neu laden. Die Einrichtung bleibt bestehen. Für eine Rückkehr die vorherige Version wieder einsetzen und neu starten.

**Entfernen** · Zuerst den Eintrag unter Geräte & Dienste entfernen. Anschließend über HACS deinstallieren oder nur den Ordner `custom_components/speicherkarte` löschen und neu starten.

[Fehler melden](https://github.com/Maverick3008/ha-speicherkarte/issues/new/choose) · [Sicherheit](SECURITY.md) · [Betatest](docs/TESTPLAN.md)
