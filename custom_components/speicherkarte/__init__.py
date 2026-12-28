import asyncio
from uuid import uuid4
from pathlib import Path
import time
import voluptuous as vol
from homeassistant.components import frontend, panel_custom, websocket_api as ws
from homeassistant.components.http import StaticPathConfig
from datetime import timedelta
from homeassistant.components import persistent_notification
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.event import async_track_time_interval
from .optimize import audit, discard
from .scan import scan, readable

DOMAIN = "speicherkarte"
CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)
URL = "/speicherkarte_static/panel.js"

async def async_setup(hass, config):
    await hass.http.async_register_static_paths([
        StaticPathConfig(URL, str(Path(__file__).with_name("panel.js")), False)
    ])
    hass.data[DOMAIN] = {"active": False, "lock": asyncio.Lock()}
    ws.async_register_command(hass, snapshot)
    ws.async_register_command(hass, areas)
    for command in (analyze, clean, schedule):
        ws.async_register_command(hass, command)
    return True

async def async_setup_entry(hass, entry):
    await panel_custom.async_register_panel(
        hass, frontend_url_path=DOMAIN, webcomponent_name="ha-speicherkarte",
        sidebar_title="Speicherkarte", sidebar_icon="mdi:view-dashboard",
        module_url=URL + "?v=1.2.0b1", require_admin=True)
    hass.data[DOMAIN]["active"] = True
    state = hass.data[DOMAIN]
    state["entry"] = entry
    async def tick(now):
        await weekly(hass, state, entry)
    entry.async_on_unload(async_track_time_interval(hass, tick, timedelta(hours=1)))
    return True

async def async_unload_entry(hass, entry):
    frontend.async_remove_panel(hass, DOMAIN)
    hass.data[DOMAIN]["active"] = False
    hass.data[DOMAIN].pop("review", None)
    hass.data[DOMAIN].pop("cache", None)
    return True


def roots(hass):
    return {"config": hass.config.config_dir,
            "media": "/media", "share": "/share", "ssl": "/ssl", "backup": "/backup"}


@ws.websocket_command({vol.Required("type"): "speicherkarte/areas"})
@ws.require_admin
@ws.async_response
async def areas(hass, connection, msg):
    if not hass.data[DOMAIN]["active"]:
        connection.send_error(msg["id"], "inactive", "Integration inaktiv")
        return
    result = await hass.async_add_executor_job(readable, roots(hass))
    connection.send_result(msg["id"], result)


@ws.websocket_command({
    vol.Required("type"): "speicherkarte/scan",
    vol.Required("root"): vol.In(["config", "media", "share", "backup", "ssl"]),
    vol.Optional("offset", default=0): vol.All(int, vol.Range(min=0, max=200000)),
    vol.Optional("token"): str,
    vol.Optional("refresh", default=False): bool,
})
@ws.require_admin
@ws.async_response
async def snapshot(hass, connection, msg):
    state = hass.data[DOMAIN]
    root = msg["root"]
    path = roots(hass)[root]
    offset = msg["offset"]
    async with state["lock"]:
        if not state["active"]:
            connection.send_error(msg["id"], "inactive", "Integration inaktiv")
            return
        cache = state.get("cache")
        if offset:
            if not cache or cache[0] != path or msg.get("token") != cache[2]["token"]:
                connection.send_error(msg["id"], "expired", "Scan wurde ersetzt. Bitte neu scannen.")
                return
        elif (not cache or cache[0] != path or
                time.monotonic() - cache[1] > (2 if msg["refresh"] else 300)):
            try:
                data = await hass.async_add_executor_job(scan, path)
            except OSError:
                connection.send_error(msg["id"], "unavailable",
                                      "Verzeichnis fehlt oder ist für Home Assistant nicht lesbar.")
                return
            if not state["active"]:
                connection.send_error(msg["id"], "inactive", "Integration inaktiv")
                return
            data["token"] = uuid4().hex
            state["cache"] = cache = (path, time.monotonic(), data)
        data = cache[2]
        connection.send_result(msg["id"], {
            **data, "nodes": data["nodes"][offset:offset+4000], "count": len(data["nodes"])
        })


@ws.websocket_command({vol.Required("type"): "speicherkarte/analyze"})
@ws.require_admin
@ws.async_response
async def analyze(hass, connection, msg):
    state = hass.data[DOMAIN]
    async with state["lock"]:
        if not state["active"]:
            return connection.send_error(msg["id"], "inactive", "Integration inaktiv")
        try:
            result, choices = await hass.async_add_executor_job(audit, hass.config.config_dir)
        except OSError:
            return connection.send_error(msg["id"], "unavailable", "/config nicht lesbar")
        if not state["active"]:
            return connection.send_error(msg["id"], "inactive", "Integration inaktiv")
        token = uuid4().hex
        state["review"] = (connection.user.id, token, time.monotonic(), choices)
        connection.send_result(msg["id"], dict(result, token=token,
                               weekly=bool(state["entry"].data.get("weekly"))))


@ws.websocket_command({
    vol.Required("type"): "speicherkarte/clean",
    vol.Required("token"): str,
    vol.Required("ids"): vol.All([str], vol.Length(min=1, max=250)),
    vol.Required("confirm"): vol.In([True]),
})
@ws.require_admin
@ws.async_response
async def clean(hass, connection, msg):
    state = hass.data[DOMAIN]
    async with state["lock"]:
        review = state.get("review")
        ids = set(msg["ids"])
        if (not state["active"] or msg.get("confirm") is not True or not review
                or review[:2] != (connection.user.id, msg["token"])
                or time.monotonic() - review[2] > 600 or not ids
                or not ids.issubset(review[3])):
            return connection.send_error(msg["id"], "expired", "Auswahl ungültig. Neu prüfen.")
        state.pop("review")
        result = await hass.async_add_executor_job(
            discard, hass.config.config_dir, [review[3][k] for k in ids])
        state.pop("cache", None)
        connection.send_result(msg["id"], result)


@ws.websocket_command({vol.Required("type"): "speicherkarte/schedule",
                       vol.Required("enabled"): bool})
@ws.require_admin
@ws.async_response
async def schedule(hass, connection, msg):
    state = hass.data[DOMAIN]
    if not state["active"]:
        return connection.send_error(msg["id"], "inactive", "Integration inaktiv")
    entry = state["entry"]
    hass.config_entries.async_update_entry(
        entry, data={**entry.data, "weekly": msg["enabled"], "last_check": time.time()})
    connection.send_result(msg["id"], msg["enabled"])


async def weekly(hass, state, entry):
    async with state["lock"]:
        if (not state["active"] or state["entry"] is not entry
                or not entry.data.get("weekly")
                or time.time() - entry.data.get("last_check", 0) < 604800):
            return
        try:
            report, _ = await hass.async_add_executor_job(audit, hass.config.config_dir)
        except OSError:
            return
        if not state["active"] or not entry.data.get("weekly") or state["entry"] is not entry:
            return
        hass.config_entries.async_update_entry(entry, data={**entry.data, "last_check": time.time()})
        if report["count"]:
            persistent_notification.async_create(
                hass, f'{report["count"]} Hinweise in /config. '
                '[Speicher optimieren](/speicherkarte) öffnen und prüfen. Nichts gelöscht.',
                title="Speicherkarte · Wochenprüfung", notification_id="speicherkarte_weekly")
