using Gde.Core;
using Gde.Economy;
using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Business;

/// <summary>
/// The own fields as a small map (game/js/bezitkaart.js, bezitvelden.js): where they lie to each other, one colour and
/// letter per stage, the one you stand on outlined.
/// </summary>
public sealed partial class FieldMap(IReadOnlyList<FieldMap.Field> fields, Func<string, string> words) : Control
{
    /// <summary>Phase null is leased out.</summary>
    public readonly record struct Field(string Id, double X, double Y, double Ha, FieldPhase? Phase, bool Here);

    private static readonly Color Ground = new(0.2f, 0.26f, 0.18f), Fallow = new(0.62f, 0.55f, 0.42f), Ploughed = new(0.45f, 0.32f, 0.2f),
        Growing = new(0.92f, 0.78f, 0.25f), Ripe = new(0.9f, 0.45f, 0.15f), Leased = new(0.75f, 0.74f, 0.68f), Ink = new(0.08f, 0.08f, 0.08f);

    public static IReadOnlyList<Field> Of(EconomyModule economy, PlayerId me, long tick, Func<string, FieldSpot?> spot, string? here)
    {
        var found = new List<Field>();
        foreach (var id in economy.Property.ParcelsOf(me))
            if (spot(id) is { } at)
                found.Add(new Field(id, at.X, at.Y, at.Ha, economy.Property.Field(me, id) is null ? null : economy.Farm.Phase(me, id, tick), id == here));
        return found;
    }

    public override void _Ready() => CustomMinimumSize = new Vector2(360, 230);

    public override void _Draw()
    {
        DrawRect(new Rect2(Vector2.Zero, Size), Ground);
        if (fields.Count == 0) return;
        double x0 = double.MaxValue, y0 = double.MaxValue, x1 = double.MinValue, y1 = double.MinValue;
        foreach (var f in fields)
        {
            var half = Math.Sqrt(f.Ha * 10000) / 2;
            (x0, y0, x1, y1) = (Math.Min(x0, f.X - half), Math.Min(y0, f.Y - half), Math.Max(x1, f.X + half), Math.Max(y1, f.Y + half));
        }
        const float Pad = 14, Legend = 26;
        var scale = Math.Min((Size.X - 2 * Pad) / Math.Max(1, x1 - x0), (Size.Y - 2 * Pad - Legend) / Math.Max(1, y1 - y0));
        var left = (Size.X - (x1 - x0) * scale) / 2;
        var top = (Size.Y - Legend - (y1 - y0) * scale) / 2;
        var font = UiTheme.Condensed;
        foreach (var f in fields)
        {
            // never smaller than its letter; world y points to the north
            var side = (float)Math.Max(20, Math.Sqrt(f.Ha * 10000) * scale);
            var centre = new Vector2((float)(left + (f.X - x0) * scale), (float)(top + (y1 - f.Y) * scale));
            var box = new Rect2(centre - new Vector2(side, side) / 2, new Vector2(side, side));
            DrawRect(box, Colour(f.Phase));
            DrawRect(box, f.Here ? Colors.White : Ink, false, f.Here ? 4 : 1);
            DrawString(font, centre + new Vector2(-10, 7), words("businessui.map.letter." + Kind(f.Phase)), HorizontalAlignment.Center, 20, 20, Ink);
        }
        var at = new Vector2(10, Size.Y - 8);
        foreach (var phase in (ReadOnlySpan<FieldPhase?>)[FieldPhase.Fallow, FieldPhase.Growing, FieldPhase.Ripe, null])
        {
            DrawRect(new Rect2(at.X, at.Y - 14, 14, 14), Colour(phase));
            var word = words("businessui.map.legend." + Kind(phase));
            DrawString(font, at + new Vector2(20, 0), word, HorizontalAlignment.Left, -1, 18, Colors.White);
            at.X += 34 + font.GetStringSize(word, HorizontalAlignment.Left, -1, 18).X;
        }
    }

    private static Color Colour(FieldPhase? phase) => phase switch
    {
        FieldPhase.Fallow => Fallow, FieldPhase.Ploughed => Ploughed, FieldPhase.Growing => Growing, FieldPhase.Ripe => Ripe, _ => Leased,
    };

    private static string Kind(FieldPhase? phase) => phase?.ToString().ToLowerInvariant() ?? "leased";
}
