extends SceneTree

func _initialize():
	call_deferred("capture")

func capture():
	var room = load("res://main.tscn").instantiate()
	if room.has_meta("gameplay"):
		room.testing = true
	root.add_child(room)
	for i in 4:
		await RenderingServer.frame_post_draw
	var result = root.get_texture().get_image().save_png("res://godot.png")
	quit(0 if result == OK else 1)
