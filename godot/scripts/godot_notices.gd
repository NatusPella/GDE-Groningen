# Writes the licence of Godot and of its third-party parts to the file given after "--" (licenses.sh).
extends SceneTree


func _init() -> void:
	var out := FileAccess.open(OS.get_cmdline_user_args()[0], FileAccess.WRITE)
	if out == null:
		quit(1)
		return
	out.store_line(Engine.get_license_text())
	for component in Engine.get_copyright_info():
		out.store_line("\n" + component["name"])
		for part in component["parts"]:
			for holder in part["copyright"]:
				out.store_line("  Copyright " + holder)
			out.store_line("  Licence: " + part["license"])
	var licences := Engine.get_license_info()
	for licence in licences:
		out.store_line("\n== " + licence + " ==\n" + licences[licence])
	out.close()
	quit()
