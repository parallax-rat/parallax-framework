extends SceneTree

func vec(a: Array) -> Vector3:
	return Vector3(a[0], a[1], a[2])

func _initialize():
	quit(1)
	var data = JSON.parse_string(FileAccess.get_file_as_string("res://input.json"))
	var room = Node3D.new()
	room.name = data.game.id
	var materials = {}
	for key in data.game.materials:
		var material = StandardMaterial3D.new()
		material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		material.albedo_color = Color.html(data.game.materials[key])
		materials[key] = material
	for e in data.game.entities:
		var n
		if e.components.has("Camera"):
			n = Camera3D.new()
			n.fov = e.components.Camera.fov
			n.far = 30000
			n.current = true
		elif e.components.has("Box"):
			n = MeshInstance3D.new()
			n.mesh = BoxMesh.new()
			n.mesh.size = vec(e.components.Box.size)
			n.mesh.material = materials[e.components.Box.material]
		else:
			push_error("Unsupported component on " + e.id)
			return
		n.name = e.id
		n.position = vec(e.position)
		n.rotation_degrees = vec(e.rotation)
		room.add_child(n)
		n.owner = room
	var packed = PackedScene.new()
	if packed.pack(room) != OK or ResourceSaver.save(packed, "res://main.tscn") != OK:
		return
	room.free()
	var saved = ResourceLoader.load("res://main.tscn", "", ResourceLoader.CACHE_MODE_IGNORE).instantiate()
	if saved.get_child_count() != data.nodes.size():
		return
	for i in data.nodes.size():
		var expected = data.nodes[i]
		var e = data.game.entities[i]
		var node = saved.get_child(i)
		# Three.js stores matrix columns consecutively.
		var m = expected.matrix
		var basis = Basis(vec(m.slice(0,3)), vec(m.slice(4,7)), vec(m.slice(8,11)))
		if node.name != expected.id or node.get_class() != expected.godot or not node.transform.is_equal_approx(Transform3D(basis, vec(m.slice(12,15)))):
			push_error("Transform or type mismatch on " + expected.id)
			return
		if node is Camera3D:
			if not is_equal_approx(node.fov, e.components.Camera.fov):
				return
		else:
			var box = e.components.Box
			if not node.mesh.size.is_equal_approx(vec(box.size)) or node.mesh.material.albedo_color.to_html(false) != data.game.materials[box.material].to_lower().trim_prefix("#"):
				return
	saved.free()
	FileAccess.open("res://report.json", FileAccess.WRITE).store_string(JSON.stringify({"checked":data.nodes.size(),"engine":Engine.get_version_info().string}))
	quit(0)
