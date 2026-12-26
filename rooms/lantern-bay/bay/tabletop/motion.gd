extends Node3D
# A destination is authoritative immediately. Only the visual catches up.
const Timing=preload("res://tabletop/board/timing.gd")
var paths = {}
var room
var duration = .46
var lift = 11.

func cancel(piece):
    Timing.stop_trail(piece)
    if paths.has(piece):
        paths[piece].kill()
        paths.erase(piece)

func travel(piece, target, animate, landed):
    cancel(piece)
    if not animate:
        piece.position = target
        return
    var start = piece.position
    var height = clampf(start.distance_to(target)*.17,minf(lift,4.),lift)
    Timing.trail(piece,room,duration)
    var tween = piece.create_tween()
    paths[piece] = tween
    tween.tween_method(func(u):
        var t = Timing.fraction(u,room.settings.motion) if room else smoothstep(0.,1.,u)
        piece.position = start.lerp(target,t) + Vector3.UP*height*pow(maxf(0.,sin(PI*u)),1.25)
    ,0.,1.,duration)
    tween.tween_callback(func():
        piece.position = target
        paths.erase(piece)
        if room and room.prefs.values.impact: room.atmosphere.play("physical",piece.global_position)
        landed.call())
