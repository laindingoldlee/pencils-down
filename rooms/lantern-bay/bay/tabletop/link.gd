extends "res://voice/room_link.gd"

signal snapshot(message)
signal wave(actor)
signal denied(reason)
signal notice(message)
signal replay(frame)
var avatar = 0
var game_id = "harbor"
var options = {}
var player_name = ""
var private_key = ""
var supplied_key = ""
var team_voice = false
const KEYS = "user://lantern-seats.cfg"

func _init():
    min_seats = 1
    max_seats = 20
    endpoint = "ws://127.0.0.1:3459/lantern/table/v1"
    for arg in OS.get_cmdline_user_args():
        if arg.begins_with("--table-url="):
            endpoint = arg.trim_prefix("--table-url=")

func allowed_endpoint():
    return (endpoint.begins_with("wss://") or endpoint.begins_with("ws://127.0.0.1:")) and endpoint.ends_with("/lantern/table/v1")

func scope(code):
    return JSON.stringify([endpoint,game_id,code,player_name.to_lower()]).sha256_text()

func admission(who, key):
    var msg = super.admission(who, key)
    msg.game = game_id
    msg.avatar = avatar
    player_name = who
    private_key = ""
    team_voice = false
    if key=="":
        watch_requested = false
        msg.seats = requested_seats
        if not options.is_empty(): msg.options = options.duplicate(true)
    elif watch_requested:
        msg.spectate = true
    else:
        var vault = ConfigFile.new()
        vault.load(KEYS)
        var token = supplied_key if supplied_key!="" else vault.get_value("seats",scope(key),"")
        if token!="": msg.token=token
    supplied_key = ""
    return msg

func admitted(msg):
    if spectating or not msg.has("token") or str(msg.token)==private_key: return
    private_key = str(msg.token)
    var vault = ConfigFile.new()
    vault.load(KEYS)
    vault.set_value("seats",scope(invite),private_key)
    if vault.save(KEYS)==OK:
        if OS.get_name() in ["Linux","macOS"]: FileAccess.set_unix_permissions(KEYS,384)
    else: notice.emit("Could not save your recovery key locally.")

func leave(message="Offline"):
    private_key = ""
    supplied_key = ""
    team_voice = false
    super.leave(message)

func send_command(msg):
    if spectating and msg.get("op")!="replay": return false
    if sock and connected() and sock.get_ready_state()==WebSocketPeer.STATE_OPEN:
        return sock.send_text(JSON.stringify(msg)) == OK
    return false

func handle_extension(msg):
    if not connected(): return
    match msg.get("op"):
        "wave": wave.emit(int(msg.actor))
        "denied": denied.emit(str(msg.message))
        "notice":
            if msg.has("team"): team_voice=msg.team
            notice.emit(str(msg.get("message","")))
        "table","replay":
            if msg.get("avatars") is Array and msg.avatars.size()==capacity and msg.get("board") is Dictionary:
                if msg.op=="table": snapshot.emit(msg)
                else: replay.emit(msg)
