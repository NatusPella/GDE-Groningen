using System.Text.Json;

namespace Gde.Game.Controls;

/// <summary>Accessibility: an action that can be switched with one tap instead of being held.</summary>
public enum Latch { None, Run, Aim, Sneak }

public sealed record ActionDef(string Id, string Context, string Group, bool Fixed, Latch Latch, InputCode[] Keys, InputCode[] Pad, string? Fallback = null)
{
    public InputCode[] Defaults(InputDevice device) => device == InputDevice.Pad ? Pad : Keys;

    public string LabelKey => $"input.action.{Id}";
}

/// <summary>The action table from data-src/input/actions.json.</summary>
public sealed class ActionCatalog
{
    private readonly Dictionary<string, ActionDef> _byId = [];
    private readonly HashSet<string> _overlapsGlobal;

    public IReadOnlyList<ActionDef> Actions { get; }

    private ActionCatalog(List<ActionDef> actions, HashSet<string> overlapsGlobal)
    {
        Actions = actions;
        _overlapsGlobal = overlapsGlobal;
        foreach (var action in actions) _byId.Add(action.Id, action);
    }

    public ActionDef? Find(string id) => _byId.GetValueOrDefault(id);

    /// <summary>Two actions clash on one code when their contexts can be live at the same moment.</summary>
    public bool Overlap(string a, string b) =>
        a == b || (a == "global" && _overlapsGlobal.Contains(b)) || (b == "global" && _overlapsGlobal.Contains(a));

    public static ActionCatalog Parse(string json)
    {
        using var document = JsonDocument.Parse(json);
        var actions = new List<ActionDef>();
        foreach (var e in document.RootElement.GetProperty("actions").EnumerateArray())
        {
            // a situation of its own without a choice of its own: whatever the player has for the action it falls back to
            var fallback = e.TryGetProperty("fallback", out var follows) ? follows.GetString() : null;
            var basis = fallback is null ? null : actions.Find(x => x.Id == fallback) ?? throw new FormatException($"unknown fallback {fallback}");
            InputCode[] Codes(string name) => basis is not null ? (name == "keys" ? basis.Keys : basis.Pad) : e.GetProperty(name).EnumerateArray()
                .Select(c => InputCode.Parse(c.GetString()!) ?? throw new FormatException($"bad input code {c}")).ToArray();
            actions.Add(new ActionDef(
                e.GetProperty("id").GetString()!, e.GetProperty("context").GetString()!, e.GetProperty("group").GetString()!,
                e.TryGetProperty("fixed", out var f) && f.GetBoolean(),
                e.TryGetProperty("latch", out var l) ? Enum.Parse<Latch>(l.GetString()!, true) : Latch.None,
                Codes("keys"), Codes("pad"), fallback));
        }
        var overlaps = document.RootElement.GetProperty("overlapsGlobal").EnumerateArray().Select(c => c.GetString()!).ToHashSet();
        return new ActionCatalog(actions, overlaps);
    }
}
