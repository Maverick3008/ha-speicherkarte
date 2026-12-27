# Speicherkarte for Home Assistant

[Deutsch](../README.md) · [Demo with sample data](demo.html)

This independent custom integration adds an administrator-only disk usage treemap to the sidebar. The panel is in German. Double-click or double-tap a directory to open it. Select a breadcrumb to go back.

The beta targets Home Assistant OS with Core 2026.3 or later. Live compatibility is still under test. Add `https://github.com/Maverick3008/ha-speicherkarte` as a custom **Integration** repository in HACS and select the pre-release, or copy the release archive's `custom_components/speicherkarte` into your configuration directory under `custom_components`. Restart Home Assistant and add **Speicherkarte** under Settings → Devices & services.

Only readable roots from the configuration directory, /media, /share, /backup and /ssl are offered. Totals reflect allocated file blocks under one root, excluding symbolic links and nested filesystems with a different device ID. The separate local disk overview uses Supervisor usage data and lists app directories by size where available. Double-click files to inspect their path and size. Partial scans may occur at 200,000 entries, about 45 seconds, depth 96 or read errors. Names and sizes are sent to the administrator's browser. Redact paths before filing issues.

To uninstall, remove the config entry, uninstall via HACS or remove the integration directory, then restart.

## Storage review

**Speicher optimieren** checks metadata in `/config` for files at least 30 days old. Only source-backed CPython bytecode in custom component cache directories can be selected for permanent removal after confirmation. Other findings are advisory. App totals are not estimated savings. Weekly notifications are optional and never trigger removal.
