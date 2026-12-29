extends SceneTree

# Forward+ light energy uses a different diffuse normalization from Three.
# This conversion is tested against the Studio fixture, not a photometric guarantee.
func energy(intensity: float) -> float:
	return intensity / PI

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
			if mat is BaseMaterial3D:
				var flags = [mat.shading_mode != BaseMaterial3D.SHADING_MODE_UNSHADED, mat.albedo_texture, mat.metallic_texture, mat.roughness_texture, mat.normal_texture, mat.emission_texture, mat.ao_texture]
				var signature = ""
				for flag in flags:
					signature += "1" if flag else "0"
				stats.surfaces.append(signature)
				if signature.substr(1).contains("1"):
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
	if data.game.has("gameplay"):
		room.set_script(load("res://player.gd"))
		room.set_meta("gameplay",data.game.gameplay)
	var materials = {}
	for key in data.game.materials:
		var material = StandardMaterial3D.new()
		var spec = data.game.materials[key]
		if spec is String:
			material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
			material.albedo_color = Color.html(spec)
		else:
			material.albedo_color = Color.html(spec.color)
			material.metallic = spec.metallic
			material.roughness = spec.roughness
			material.emission_enabled = true
			material.emission = Color.html(spec.emissive)
		materials[key] = material
	for e in data.game.entities:
		var n
		if e.components.has("Camera"):
			n = Camera3D.new()
			n.fov = e.components.Camera.fov
			n.far = 30000
			n.current = true
			if data.game.has("environment"):
				var settings = data.game.environment
				var env = Environment.new()
				env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
				env.ambient_light_color = Color.html(settings.ambient)
				env.ambient_light_energy = energy(settings.intensity)
				env.tonemap_mode = Environment.TONE_MAPPER_ACES if settings.toneMapping == "aces" else Environment.TONE_MAPPER_LINEAR
				env.tonemap_exposure = settings.exposure
				# Preserve the ACES highlight roll-off instead of normalizing at 1.0.
				if settings.toneMapping == "aces":
					env.tonemap_white = 16.0
				n.environment = env
		elif e.components.keys()[0].ends_with("Light"):
			var kind = e.components.keys()[0]
			var light = e.components[kind]
			match kind:
				"PointLight":
					n = OmniLight3D.new()
					n.omni_range = light.range
					n.omni_attenuation = 2.0
				"SpotLight":
					n = SpotLight3D.new()
					n.spot_range = light.range
					n.spot_attenuation = 2.0
					# Match the hard edge of Three.js SpotLight with zero penumbra.
					n.spot_angle_attenuation = 0.001
					n.spot_angle = light.angle
				"DirectionalLight":
					n = DirectionalLight3D.new()
				_:
					return
			n.light_color = Color.html(light.color)
			n.light_energy = energy(light.intensity)
			n.shadow_enabled = light.shadows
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
			if data.game.has("environment"):
				var env = node.environment
				var spec = data.game.environment
				var mode = Environment.TONE_MAPPER_ACES if spec.toneMapping == "aces" else Environment.TONE_MAPPER_LINEAR
				if not env or (spec.toneMapping == "aces" and env.tonemap_white != 16.0) or env.tonemap_mode != mode or not is_equal_approx(env.tonemap_exposure, spec.exposure) or not is_equal_approx(env.ambient_light_energy, energy(spec.intensity)) or not env.ambient_light_color.is_equal_approx(Color.html(spec.ambient)):
					push_error("Environment mismatch")
					return
		elif node is Light3D:
			var spec = e.components.values()[0]
			if node.shadow_enabled != spec.shadows or not is_equal_approx(node.light_energy, energy(spec.intensity)) or not node.light_color.is_equal_approx(Color.html(spec.color)):
				push_error("Light mismatch on " + e.id)
				return
			if node is OmniLight3D and (not is_equal_approx(node.omni_range, spec.range) or node.omni_attenuation != 2.0):
				return
			if node is SpotLight3D and (node.spot_attenuation != 2.0 or not is_equal_approx(node.spot_angle_attenuation, 0.001) or not is_equal_approx(node.spot_angle, spec.angle) or not is_equal_approx(node.spot_range, spec.range)):
				return
		elif e.components.has("Model"):
			var stats = {"surfaces":[],"textured":0,"triangles":0,"low":Vector3.INF,"high":-Vector3.INF}
			measure(node, Transform3D.IDENTITY, stats)
			var g = expected.geometry
			stats.surfaces.sort()
			if stats.surfaces != g.surfaces:
				push_error("Material mismatch on %s: %s vs %s" % [e.id, stats.surfaces, g.surfaces])
				return
			if stats.textured != g.textured or stats.triangles == 0 or stats.triangles != g.triangles or not stats.low.is_equal_approx(vec(g.min)) or not stats.high.is_equal_approx(vec(g.max)):
				push_error("Geometry mismatch on " + e.id)
				return
		else:
			var box = e.components.Box
			var spec = data.game.materials[box.material]
			var mat = node.mesh.material
			var color = spec if spec is String else spec.color
			if not node.mesh.size.is_equal_approx(vec(box.size)) or not mat.albedo_color.is_equal_approx(Color.html(color)):
				return
			if spec is Dictionary and (not is_equal_approx(mat.metallic, spec.metallic) or not is_equal_approx(mat.roughness, spec.roughness) or not mat.emission.is_equal_approx(Color.html(spec.emissive))):
				push_error("PBR mismatch on " + e.id)
				return
	saved.free()
	FileAccess.open("res://report.json", FileAccess.WRITE).store_string(JSON.stringify({"checked":data.nodes.size(),"engine":Engine.get_version_info().string}))
	quit(0)
