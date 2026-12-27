extends RefCounted
# This optional solo workshop never submits or mutates a multiplayer move.
const SUITS = ["Pearl","Aurora","Saffron","Tide"]
const INKS = ["315579","376446","8b3f31","743e5f"]
var cards = []
var rows = {}
var destinations = {}
var capacity
var rng = RandomNumberGenerator.new()
var sequence = 0

func add(id,kind,title,value,x,z,ink="ba512e"):
    rows[id] = {"id":id,"kind":kind,"title":title,"value":value,
        "seat":-1,"zone":"center","x":x,"z":z,"color":ink}
    destinations[id] = Vector2(x,z)

func reset(n,seed_value=197):
    capacity = n
    rng.seed = seed_value
    rows.clear()
    cards.clear()
    sequence = 0
    for i in maxi(48,n*4): cards.append(i)
    shuffle()
    add("deck","deck","Chart deck",cards.size(),-22,-9)
    rows.deck.back = true
    add("chest","container","Treasure chest",0,-8,-9,"2f6658")
    add("tracker","tracker","Score",0,7,-9)
    add("wheel","wheel","Compass",1,22,-9)
    add("tile","tile","Shore tile",3,-22,9,"205b51")
    add("coin","token","Doubloon",5,-10,9)
    add("pawn","pawn","Navigator",1,0,9,"3668a2")
    add("die","die","Ivory die",4,10,9)
    add("marker","marker","Initiative",1,22,9,"36785c")
    for i in n:
        var hand = draw(i)
        hand.cue = ""
    return snapshot()

func shuffle():
    for i in range(cards.size()-1,0,-1):
        var j = rng.randi_range(0,i)
        var t = cards[j]
        cards[j] = cards[i]
        cards[i] = t

func draw(seat):
    if cards.is_empty(): return {}
    var num = cards.pop_back()
    var id = "chart"+str(num)
    var item = {"id":id,"kind":"card","title":SUITS[num%4],"value":1+num%9,
        "color":INKS[num%4],"seat":seat,"zone":"hand","back":seat!=0,
        "rules":"Add this many pearls to your cargo.","cue":"deal","from":"deck"}
    rows[id] = item
    rows.deck.value = cards.size()
    return item

func options(id):
    var row = rows[id]
    match row.kind:
        "deck":
            var ops = ["Shuffle"]
            if cards.size()>=capacity: ops.push_front("Deal")
            if not cards.is_empty(): ops.push_front("Draw")
            ops.append("Reset")
            return ops
        "card":
            var ops = ["Reveal" if row.get("back",false) else "Flip"]
            if row.zone!="discard": ops.append("Discard")
            if row.zone=="hand": ops.append_array(["Rearrange","Buy"])
            else: ops.append("Return")
            return ops
        "die": return ["Roll","Tray" if row.seat<0 else "Return"]
        "wheel": return ["Spin"]
        "tile": return ["Rotate","Reveal","Transform"]
        "container": return ["Close" if row.get("open",false) else "Open"]
        "tracker": return ["Advance","Reset score"]
        "marker": return ["Pass","Return"]
        "pawn": return ["Place","Move","Upgrade","Capture","Return"]
        "token":
            var ops = ["Stack","Exchange","Count","Return"]
            if id!="coin": ops.append("Remove")
            return ops
    return []

func snapshot():
    var actions = []
    var items = []
    for id in rows:
        var row = rows[id]
        var safe = row.duplicate()
        if row.get("back",false):
            safe = {"kind":row.kind,"seat":row.seat,"zone":row.zone,"id":id,"back":true}
            for key in ["x","z","cue","from","serial"]:
                if row.has(key): safe[key]=row[key]
        items.append(safe)
        for option in options(id):
            actions.append({"component":id,"label":option,"move":{"id":id,"option":option}})
    return {"components":items,"componentActions":actions}

func action(id,option):
    if not rows.has(id) or not option in options(id): return snapshot()
    sequence += 1
    var row = rows[id]
    row.cue = option.to_lower().replace(" ","_")
    row.serial = sequence
    match option:
        "Draw": draw(0)
        "Deal":
            for i in capacity: draw(i)
        "Shuffle": shuffle()
        "Reset": return reset(capacity)
        "Discard": row.zone = "discard"
        "Buy":
            row.zone = "purchases"
            row.back = false
        "Rearrange":
            rows.erase(id)
            rows[id] = row
        "Reveal","Flip":
            if row.kind=="tile":
                row.value = rng.randi_range(1,9)
            else: row.back = not row.get("back",false)
        "Roll": row.value = rng.randi_range(1,6)
        "Spin": row.value = rng.randi_range(1,8)
        "Tray","Place","Capture","Exchange","Pass":
            row.seat = (row.seat+1)%capacity if option=="Pass" else 0
            row.zone = {"Tray":"dice","Place":"board","Capture":"resources",
                "Exchange":"resources","Pass":"board"}[option]
        "Return":
            if row.kind=="card": row.zone = "hand"
            else:
                row.seat = -1
                row.zone = "center"
                row.x = destinations[id].x
                row.z = destinations[id].y
        "Upgrade":
            row.value = row.value%4+1
            row.color = INKS[row.value-1]
        "Move":
            row.seat = -1
            row.zone = "center"
            row.z = 17 if row.z==9 else 9
        "Stack":
            if rows.size()>=180: return snapshot()
            add("coin"+str(sequence),"token","Doubloon",5,-10,9)
            var token = rows["coin"+str(sequence)]
            token.cue = "stack"
            token.from = "chest"
        "Remove":
            rows.erase(id)
        "Count":
            rows.tracker.value = 0
            for other in rows.values():
                if other.kind=="token": rows.tracker.value += other.value
        "Rotate": row.angle = fposmod(row.get("angle",0.)+60.,360.)
        "Transform": row.color = INKS[(INKS.find(row.color)+1)%4]
        "Advance": row.value += 1
        "Reset score": row.value = 0
        "Open","Close": row.open = option=="Open"
    return snapshot()
