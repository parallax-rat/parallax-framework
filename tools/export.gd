extends SceneTree

func vec(a: Array) -> Vector3:
	return Vector3(a[0], a[1], a[2])

func own_children(node, room):
	for child in node.get_children():
		child.owner = room
		own_children(child, room)

func measure(node, parent_transform, stats):
	var t = parent_transform * node.transform
	if node is MeshInstance3D:
		for i in node.mesh.get_surface_count():
			var mat = node.mesh.surface_get_material(i)
			if mat is BaseMaterial3D and mat.albedo_texture != null:
				stats.textured += 1
		var faces = node.mesh.get_faces()
		stats.triangles += faces.size() / 3
		for v in faces:
			stats.low = stats.low.min(t * v)
			stats.high = stats.high.max(t * v)
	for child in node.get_children():
		measure(child, t, stats)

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
		elif e.components.has("Model"):
			var doc = GLTFDocument.new()
			var state = GLTFState.new()
			var path = "res://" + data.game.models[e.components.Model.asset].file + ".bin"
			if doc.append_from_buffer(FileAccess.get_file_as_bytes(path), "res://", state) != OK:
				push_error("GLB import failed on " + e.id)
				return
			n = Node3D.new()
			var model = doc.generate_scene(state)
			if model == null:
				return
			n.add_child(model)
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
		own_children(n, room)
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
		elif e.components.has("Model"):
			var stats = {"textured":0,"triangles":0,"low":Vector3.INF,"high":-Vector3.INF}
			measure(node, Transform3D.IDENTITY, stats)
			var g = expected.geometry
			if stats.textured != g.textured or stats.triangles == 0 or stats.triangles != g.triangles or not stats.low.is_equal_approx(vec(g.min)) or not stats.high.is_equal_approx(vec(g.max)):
				push_error("Geometry mismatch on " + e.id)
				return
		else:
			var box = e.components.Box
			if not node.mesh.size.is_equal_approx(vec(box.size)) or node.mesh.material.albedo_color.to_html(false) != data.game.materials[box.material].to_lower().trim_prefix("#"):
				return
	saved.free()
	FileAccess.open("res://report.json", FileAccess.WRITE).store_string(JSON.stringify({"checked":data.nodes.size(),"engine":Engine.get_version_info().string}))
	quit(0)
