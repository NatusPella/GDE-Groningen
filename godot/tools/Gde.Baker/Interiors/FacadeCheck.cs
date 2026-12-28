using System.Text.Json;

namespace Gde.Baker.Interiors;

/// <summary>Holds the front door and the windows of the facade against the trace, value for value.</summary>
internal static class FacadeCheck
{
    public static void Run(Action<string, bool, Func<string>> add, JsonElement root, Building b, Spots spots, Func<string> where)
    {
        var row = root.GetProperty("b");
        var want = root.GetProperty("entrance");
        // the row as the tile has it, to cap it here
        var before = row.GetProperty("cap");
        var capped = FacadeDoor.Cap(b with { H = before.GetProperty("h").GetDouble(), Hm = before.GetProperty("hm").GetDouble() });
        add("facade cap", capped.H == b.H && capped.Hm == b.Hm, () => $"{where()}: {b.H} {b.Hm} / {capped.H} {capped.Hm}");
        // whether a model of its own stands there is not decided here (the landmark registries): taken from the trace
        var (drawn, got) = FacadeDoor.Of(capped, spots, want.ValueKind == JsonValueKind.False && string.IsNullOrEmpty(b.Landmark), out var front);
        // the row of the trace is from after the builder, so what it keeps from the row cannot be seen here
        var shown = row.TryGetProperty("shopFront", out var sf) && sf.ValueKind == JsonValueKind.String ? sf.GetString() : null;
        add("facade shop front", front == shown, () => $"{where()}: {shown} / {front}");
        var there = want.ValueKind == JsonValueKind.Object;
        add("facade door there", there == (got is not null) && (want.ValueKind == JsonValueKind.False) == !drawn, () => $"{where()}: {want.ValueKind} / {drawn} {got is not null}");
        if (!there || got is null) return;
        var w = Check.ReadEntrance(want);
        add("facade door place", w.Edge == got.Edge && w.C == got.C && w.W == got.W && w.H == got.H && w.Shop == got.Shop, () => $"{where()}: {w} / {got}");
        add("facade door heights", w.FloorH == got.FloorH && w.Floors == got.Floors && w.Depth == got.Depth && w.Archetype == got.Archetype, () => $"{where()}: {w} / {got}");
        add("facade door colours", w.DoorColor == got.DoorColor && w.FrameColor == got.FrameColor, () => $"{where()}: {w.DoorColor} {w.FrameColor} / {got.DoorColor} {got.FrameColor}");
        add("facade room behind the window", w.Look == got.Look, () => $"{where()}: {w.Look} / {got.Look}");
        add("facade windows", w.Windows.SequenceEqual(got.Windows), () => $"{where()}: {string.Join(" ", w.Windows)} / {string.Join(" ", got.Windows)}");
    }
}
