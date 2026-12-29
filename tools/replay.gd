extends SceneTree
func _initialize():
	call_deferred("run")

func run():
	quit(1)
	var room=load("res://main.tscn").instantiate()
	room.testing=true
	root.add_child(room)
	room.slot="res://test-save.json"
	var trace=[]
	var actions=JSON.parse_string(FileAccess.get_file_as_string("res://actions.json"))
	for action in actions:
		if action is Array:
			room.walk(action[0],action[1])
		elif action=="use":
			room.interact()
		elif action=="save":
			if not room.save_checkpoint():
				return
		elif action=="load":
			if not room.restore():
				return
		else:
			return
		room.sync_view()
		var hidden=[]
		for id in room.actors:
			if not room.get_node(NodePath(id)).visible:
				hidden.append(id)
		hidden.sort()
		trace.append({"state":room.state.duplicate(true),"events":room.events.duplicate(),"hidden":hidden})
	FileAccess.open("res://native-trace.json",FileAccess.WRITE).store_string(JSON.stringify(trace,"",true,true))
	room.free()
	quit(0)
