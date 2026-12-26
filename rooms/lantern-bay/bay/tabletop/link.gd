extends "res://voice/room_link.gd"

signal snapshot(message)
signal wave(actor)
signal denied(reason)
var avatar = 0
var game_id = "harbor"

func _init():
    min_seats = 1
    max_seats = 20
    endpoint = "ws://127.0.0.1:3459/lantern/table/v1"
    for arg in OS.get_cmdline_user_args():
        if arg.begins_with("--table-url="):
            endpoint = arg.trim_prefix("--table-url=")

func allowed_endpoint():
    return (endpoint.begins_with("wss://") or endpoint.begins_with("ws://127.0.0.1:")) and endpoint.ends_with("/lantern/table/v1")

func admission(who, key):
    var msg = super.admission(who, key)
    msg.game = game_id
    msg.avatar = avatar
    if key=="": msg.seats = requested_seats
    return msg

func send_command(msg):
    if sock and seat >= 0 and sock.get_ready_state() == WebSocketPeer.STATE_OPEN:
        return sock.send_text(JSON.stringify(msg)) == OK
    return false

func handle_extension(msg):
    if seat < 0: return
    match msg.get("op"):
        "wave": wave.emit(int(msg.actor))
        "denied": denied.emit(str(msg.message))
        "table":
            if msg.get("avatars") is Array and msg.avatars.size()==capacity and msg.get("board") is Dictionary:
                snapshot.emit(msg)
