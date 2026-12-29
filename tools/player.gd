extends Node3D

var config: Dictionary
var actors: Dictionary
var view: Camera3D
var initial: Dictionary
var state: Dictionary
var events: Array = []
var slot: String
var label: Label
var toast := ""
var expiry := 0
var testing := false

func _ready():
	config = get_meta("gameplay")
	actors = config.actors
	for child in get_children():
		if child is Camera3D:
			view = child
	initial = {"version":1,"scene":str(name),"x":view.position.x,"z":view.position.z,"pitch":view.rotation.x,"yaw":view.rotation.y,"inventory":[],"opened":[],"complete":false}
	state = initial.duplicate(true)
	slot = "user://parallax_" + str(name) + ".json"
	if testing:
		return
	label = Label.new()
	var hud = CanvasLayer.new()
	add_child(hud)
	hud.add_child(label)
	var dot = ColorRect.new()
	hud.add_child(dot)
	dot.set_anchors_preset(Control.PRESET_CENTER)
	dot.size = Vector2(4,4)
	dot.position -= Vector2(2,2)
	dot.mouse_filter = Control.MOUSE_FILTER_IGNORE
	label.position = Vector2(22,18)
	label.add_theme_color_override("font_color",Color.html("#dcfff7"))
	label.add_theme_color_override("font_outline_color",Color.html("#061320"))
	label.add_theme_constant_override("outline_size",5)
	label.add_theme_font_size_override("font_size",18)

func inside(id, x, z, margin):
	var node = get_node(NodePath(id))
	return abs(x-node.position.x)<node.mesh.size.x/2+margin and abs(z-node.position.z)<node.mesh.size.z/2+margin

func blocked(x,z,s):
	for id in actors:
		var kind = actors[id].type
		if (kind=="solid" or (kind=="door" and not s.opened.has(id))) and inside(id,x,z,config.radius):
			return true
	return false

func walk(dx,dz):
	if state.complete:
		return
	var steps = ceili(sqrt(dx*dx+dz*dz)/config.radius)
	for i in steps:
		if not blocked(state.x+dx/steps,state.z,state):
			state.x += dx/steps
		if not blocked(state.x,state.z+dz/steps,state):
			state.z += dz/steps
	for id in actors:
		var a=actors[id]
		if a.type=="exit" and state.opened.has(a.requires) and inside(id,state.x,state.z,0.0000001):
			state.complete=true
			events.append("exit:"+id)
			break

func nearest():
	var best=""
	var limit=config.reach
	for id in actors:
		if actors[id].type not in ["pickup","door"] or state.inventory.has(id) or state.opened.has(id):
			continue
		var pos=get_node(NodePath(id)).position
		var distance=Vector2(pos.x-state.x,pos.z-state.z).length()
		if distance<=limit:
			best=id
			limit=distance
	return best

func message(value):
	toast=value
	expiry=Time.get_ticks_msec()+1300

func cue(id,event):
	var player=AudioStreamPlayer3D.new()
	var stream=AudioStreamWAV.new()
	stream.mix_rate=22050
	stream.format=AudioStreamWAV.FORMAT_16_BITS
	var bytes=PackedByteArray()
	bytes.resize(7938)
	var hz={"pickup":850,"locked":98,"open":190}[event]
	var phase=0.0
	for i in 3969:
		var t=float(i)/22050.0
		phase+=TAU*hz*pow(45.0/hz,min(t/.15,1.0))/22050.0
		bytes.encode_s16(i*2,int(6500*sin(phase)*exp(-31*t)))
	stream.data=bytes
	player.stream=stream
	add_child(player)
	player.position=get_node(NodePath(id)).position
	player.finished.connect(player.queue_free)
	player.play()

func interact():
	var id=nearest()
	if id=="" or state.complete:
		return
	var a=actors[id]
	var event="locked"
	if a.type=="pickup":
		state.inventory.append(id)
		event="pickup"
		message("Collected "+id)
	elif state.inventory.has(a.requires):
		state.opened.append(id)
		event="open"
		message("Door unlocked")
	else:
		message("Locked · find "+a.requires)
	events.append(event+":"+id)
	if not testing:
		cue(id,event)

func save_checkpoint():
	var f=FileAccess.open(slot,FileAccess.WRITE)
	if not f:
		return false
	f.store_string(JSON.stringify(state,"",true,true))
	f.close()
	events.append("save")
	return true

func restore():
	if not FileAccess.file_exists(slot):
		return false
	var s=JSON.parse_string(FileAccess.get_file_as_string(slot))
	if not s is Dictionary or s.get("version")!=1 or s.get("scene")!=initial.scene or not s.get("inventory") is Array or not s.get("opened") is Array or not s.get("complete") is bool:
		return false
	for k in ["x","z","yaw","pitch"]:
		if typeof(s.get(k)) not in [TYPE_FLOAT,TYPE_INT] or not is_finite(s[k]):
			return false
	for id in s.inventory:
		if not actors.has(id) or actors[id].type!="pickup":
			return false
	for id in s.opened:
		if not actors.has(id) or actors[id].type!="door" or not s.inventory.has(actors[id].requires):
			return false
	if blocked(s.x,s.z,s):
		return false
	state=s
	events.append("load")
	return true

func _input(e):
	if testing:
		return
	if e is InputEventMouseButton and e.pressed:
		Input.mouse_mode=Input.MOUSE_MODE_CAPTURED
	if e is InputEventMouseMotion and Input.mouse_mode==Input.MOUSE_MODE_CAPTURED:
		state.yaw-=e.relative.x*.0025
		state.pitch=clamp(state.pitch-e.relative.y*.0025,-1.45,1.45)
	if e is InputEventKey and e.pressed and not e.echo:
		match e.physical_keycode:
			KEY_ESCAPE: Input.mouse_mode=Input.MOUSE_MODE_VISIBLE
			KEY_E: interact()
			KEY_F: message("Checkpoint saved" if save_checkpoint() else "Could not save")
			KEY_R: message("Checkpoint restored" if restore() else "No valid checkpoint")
			KEY_N:
				state=initial.duplicate(true)
				events.append("restart")
				message("Restarted")

func axis(a,b):
	return int(Input.is_physical_key_pressed(a))-int(Input.is_physical_key_pressed(b))

func _process(delta):
	if testing:
		return
	var dt=min(.05,delta)
	state.yaw+=axis(KEY_LEFT,KEY_RIGHT)*dt*2
	var v=Vector2(axis(KEY_D,KEY_A),axis(KEY_S,KEY_W)).normalized().rotated(-state.yaw)*dt*config.speed
	walk(v.x,v.y)
	sync_view()

func sync_view():
	view.position.x=state.x
	view.position.z=state.z
	view.rotation.y=state.yaw
	view.rotation.x=state.pitch
	for id in actors:
		get_node(NodePath(id)).visible=not state.inventory.has(id) and not state.opened.has(id)
	if testing:
		return
	var goal="Find the gold badge"
	if state.complete:
		goal="Route complete · N to replay"
	elif not state.opened.is_empty():
		goal="Cross the mint threshold"
	elif not state.inventory.is_empty():
		goal="Unlock the hatch"
	var prompt="E  /  "+nearest() if nearest()!="" else ""
	label.text="RELAY   /   02     "+goal+"\nInventory   "+(", ".join(state.inventory) if not state.inventory.is_empty() else "Empty")+"\nClick to look · WASD move · Arrows turn · E use · F save · R load · N restart · Esc release\n"+(toast if Time.get_ticks_msec()<expiry else prompt)
