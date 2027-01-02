using System.Text;
using Godot;

namespace Gde.Game.Rendering;

/// <summary>
/// Keeps one material of every shader variant alive. Godot frees the shader of a material, and every pipeline made for
/// it, when the last material that uses it goes: closing a shop or losing a job vehicle then meant compiling it all
/// again the next time, frames of hundreds of milliseconds. Every node that draws is looked at once it is in the tree.
/// </summary>
internal sealed partial class ShaderVariants : Node
{
    private static readonly Dictionary<string, Shader> Shaders = [];
    private readonly List<Node> _added = [];
    private readonly HashSet<ulong> _seen = [];
    private readonly Dictionary<string, Material> _kept = [];
    private readonly Dictionary<string, StringName[]> _switches = [];
    private readonly StringBuilder _key = new();

    /// <summary>The one shader of this code: a shader of its own per object is compiled per object.</summary>
    public static Shader Shared(string code) => Shaders.TryGetValue(code, out var shader) ? shader : Shaders[code] = new Shader { Code = code };

    public override void _EnterTree() => GetTree().NodeAdded += Added;

    public override void _ExitTree() => GetTree().NodeAdded -= Added;

    private void Added(Node node)
    {
        if (node is GeometryInstance3D) _added.Add(node);
    }

    // a frame later than the node came in: the mesh and the materials are often set after it is added
    public override void _Process(double delta)
    {
        if (_added.Count == 0) return;
        foreach (var node in _added)
            if (IsInstanceValid(node)) Look((GeometryInstance3D)node);
        _added.Clear();
    }

    private void Look(GeometryInstance3D node)
    {
        Keep(node.MaterialOverride);
        Keep(node.MaterialOverlay);
        switch (node)
        {
            case MeshInstance3D { Mesh: { } mesh } instance:
                for (var i = 0; i < mesh.GetSurfaceCount(); i++) Keep(instance.GetSurfaceOverrideMaterial(i) ?? mesh.SurfaceGetMaterial(i));
                break;
            case MultiMeshInstance3D { Multimesh.Mesh: { } shared }:
                Surfaces(shared);
                break;
            case CpuParticles3D { Mesh: { } particle }:
                Surfaces(particle);
                break;
            case GpuParticles3D particles:
                Keep(particles.ProcessMaterial);
                if (particles.DrawPass1 is { } pass) Surfaces(pass);
                break;
        }
    }

    private void Surfaces(Mesh mesh)
    {
        for (var i = 0; i < mesh.GetSurfaceCount(); i++) Keep(mesh.SurfaceGetMaterial(i));
    }

    private void Keep(Material? material)
    {
        if (material is null || !_seen.Add(material.GetInstanceId())) return;
        var key = Key(material);
        // a copy: the owner may still change its own into another variant
        if (_kept.ContainsKey(key)) return;
        _kept[key] = material is ShaderMaterial ? material : (Material)material.Duplicate();
        // for the audit: a hitch with shaders in it then says which material came in new
        Audit.AuditProbe.Loads?.Add("nieuw materiaal " + (material is ShaderMaterial shaded ? shaded.Shader?.ResourcePath : material.GetClass()));
    }

    // what makes Godot write a shader of its own: the switches and choices, and which textures there are
    private string Key(Material material)
    {
        if (material is ShaderMaterial own) return "shader " + own.Shader?.GetInstanceId();
        var type = material.GetClass();
        if (!_switches.TryGetValue(type, out var names))
            _switches[type] = names = [.. material.GetPropertyList()
                .Where(p => (Variant.Type)p["type"].AsInt32() is Variant.Type.Bool or Variant.Type.Int or Variant.Type.Object)
                .Select(p => new StringName(p["name"].AsString()))];
        _key.Clear().Append(type);
        foreach (var name in names)
        {
            var value = material.Get(name);
            _key.Append('|');
            if (value.VariantType == Variant.Type.Object) _key.Append(value.AsGodotObject() is null ? 0 : 1);
            else _key.Append(value.AsInt64());
        }
        return _key.ToString();
    }
}
