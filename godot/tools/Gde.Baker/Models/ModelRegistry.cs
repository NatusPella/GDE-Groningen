using System.IO.Compression;
using System.Text.Json;

namespace Gde.Baker.Models;

/// <summary>
/// A group of model builders ported from the JavaScript game. Every class that implements this is found by itself
/// (no shared list to edit, so packages can be ported side by side).
/// </summary>
internal interface IModelPackage
{
    void Register(ModelRegistry models);
}

/// <summary>
/// The model builders written in C#, by key. A key is registered only when every frozen model of that key comes out the
/// same ("Gde.Baker models" proves it); all other models still come from the frozen file (ADR 0116).
/// </summary>
internal sealed class ModelRegistry
{
    private readonly Dictionary<string, Func<JsonElement, Framing.Model>> _builders = [];

    private static readonly Lazy<ModelRegistry> Loaded = new(() =>
    {
        var registry = new ModelRegistry();
        foreach (var type in typeof(ModelRegistry).Assembly.GetTypes().Where(t => !t.IsAbstract && t.IsAssignableTo(typeof(IModelPackage))).OrderBy(t => t.FullName, StringComparer.Ordinal))
            ((IModelPackage)Activator.CreateInstance(type)!).Register(registry);
        return registry;
    });

    public static ModelRegistry All => Loaded.Value;

    public void Add(string key, Func<JsonElement, Framing.Model> builder) => _builders.Add(key, builder);

    /// <summary>A builder for every key of a family whose keys are names, such as markt:&lt;name&gt; (the key is then "markt:*").</summary>
    public void Family(string family, Func<JsonElement, Framing.Model> builder) => _builders.Add(family + ":*", builder);

    private Func<JsonElement, Framing.Model>? Find(string key) =>
        _builders.GetValueOrDefault(key) ?? _builders.GetValueOrDefault(key[..(key.IndexOf(':') + 1)] + "*");

    /// <summary>A hero model: the near builder and the far silhouette of one registry entry of the game.</summary>
    public void Hero(string key, Action<HeroBuilder, HeroInput> build, Action<HeroBuilder, HeroInput> far) =>
        Add(key, input =>
        {
            var p = new HeroInput(input);
            var builder = new HeroBuilder(p.Level);
            (p.Far ? far : build)(builder, p);
            return builder.Model();
        });

    public bool Has(string key) => Find(key) is not null;

    public Framing.Model Build(string key, JsonElement input) => Find(key)!(input);

    /// <summary>
    /// The key of a frozen model's input: hero:&lt;id&gt;, hero:fam:&lt;family&gt; (province), kit:&lt;kind&gt;, art:&lt;kind&gt;,
    /// landmark3d:&lt;name&gt;, markt:&lt;name&gt;, top5000:&lt;type&gt;.
    /// </summary>
    public static string KeyOf(JsonElement input)
    {
        static string Text(JsonElement e, string name) =>
            e.ValueKind == JsonValueKind.Object && e.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString()! : "";
        var family = Text(input, "family");
        string Of(string record, params string[] names)
        {
            if (!input.TryGetProperty(record, out var e)) return "";
            foreach (var name in names)
                if (Text(e, name) is { Length: > 0 } text) return text;
            return "";
        }
        return family switch
        {
            "hero" => Text(input, "fam") is { Length: > 0 } fam ? "hero:fam:" + fam : "hero:" + Text(input, "id"),
            "kit" => "kit:" + Of("p", "kind", "type"),
            "art" => "art:" + Of("work", "soort"),
            "top5000" => "top5000:" + Of("top", "type"),
            // a building of the map tiles one of the kits fits is keyed by the kit kind, not by its name
            "landmark3d" when input.TryGetProperty("b", out var b) && b.TryGetProperty("_kitItem", out var item) && item.ValueKind == JsonValueKind.Object =>
                "landmark3d:kit:" + Text(item, "k"),
            _ => family + ":" + Of("b", "landmark", "name", "model", "type"),
        };
    }

    /// <summary>The inputs next to a frozen file, one per model number; null when there is none.</summary>
    public static JsonDocument? Inputs(string landmarks)
    {
        var file = Path.Combine(Path.GetDirectoryName(Path.GetFullPath(landmarks))!, "inputs.json.gz");
        if (!File.Exists(file)) return null;
        using var gzip = new GZipStream(File.OpenRead(file), CompressionMode.Decompress);
        return JsonDocument.Parse(gzip);
    }
}

/// <summary>What a hero builder is given: P of herokit.js, the level, and for a province model its outline and look.</summary>
internal readonly struct HeroInput(JsonElement input)
{
    public JsonElement Raw => input;

    public JsonElement P => input.GetProperty("P");

    public int Level => input.GetProperty("level").GetInt32();

    public bool Far => input.GetProperty("far").GetBoolean();

    public double Len => P.GetProperty("len").GetDouble();

    public double Wid => P.GetProperty("wid").GetDouble();

    public double H => P.GetProperty("h").GetDouble();

    /// <summary>The true outline in the model's frame, empty when the data has none.</summary>
    public List<V2> Poly => input.TryGetProperty("poly", out var poly) && poly.ValueKind == JsonValueKind.Array
        ? poly.EnumerateArray().Select(q => new V2(q[0].GetDouble(), q[1].GetDouble())).ToList()
        : [];

    public bool Round => input.TryGetProperty("round", out var r) && r.ValueKind is not (JsonValueKind.False or JsonValueKind.Null)
        && (r.ValueKind != JsonValueKind.Number || r.GetDouble() != 0);

    /// <summary>A number of the look (heroprovincie_looks.js) or null.</summary>
    public double? Look(string name) =>
        input.TryGetProperty("look", out var look) && look.TryGetProperty(name, out var v)
            ? v.ValueKind switch { JsonValueKind.Number => v.GetDouble(), JsonValueKind.True => 1, JsonValueKind.False => 0, _ => null }
            : null;

    /// <summary>A colour of the look or the fallback.</summary>
    public int LookColour(string name, int fallback) => Look(name) is { } v ? (int)v : fallback;
}
