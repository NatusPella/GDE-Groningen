namespace Gde.World;

public enum CrownShape : byte { Round, Oval, Spreading, Columnar, Weeping, Conical, Pollard }

/// <summary>One kind of tree (game/js/greenery.js SPECIES): height and crown radius range in metres, the clear stem as a
/// share of the height, summer leaf and bark colour.</summary>
public sealed record TreeSpec(InstanceKind Kind, string Id, float LowHeight, float HighHeight, CrownShape Crown, float LowRadius, float HighRadius,
    float Stem, int Leaf, int Bark)
{
    public float ReferenceHeight => (LowHeight + HighHeight) / 2;
}

/// <summary>The drawn shape of one tree in metres: trunk, crown radius and vertical radius, height of the crown centre.</summary>
public readonly record struct TreeDims(float Height, float Radius, float Vertical, float Trunk, float TrunkRadius, float Centre);

public static class TreeSpecies
{
    /// <summary>In the order of the species index of the game data.</summary>
    public static readonly TreeSpec[] All =
    [
        new(InstanceKind.Tree, "linde", 14, 20, CrownShape.Round, 3.8f, 5.4f, 0.3f, 0x4f7d3a, 0x4d3a28),
        new(InstanceKind.Plane, "plataan", 16, 22, CrownShape.Spreading, 5.2f, 7.2f, 0.3f, 0x5d8a42, 0x8f826a),
        new(InstanceKind.Oak, "eik", 14, 20, CrownShape.Spreading, 5, 6.8f, 0.25f, 0x48703a, 0x4a3a2c),
        new(InstanceKind.Beech, "beuk", 16, 22, CrownShape.Round, 5, 6.6f, 0.25f, 0x527a33, 0x6d6a62),
        new(InstanceKind.Ash, "es", 16, 22, CrownShape.Oval, 4, 5.4f, 0.35f, 0x6a9148, 0x6a6258),
        new(InstanceKind.Maple, "esdoorn", 12, 18, CrownShape.Round, 3.8f, 5.2f, 0.3f, 0x58873e, 0x5a4a3a),
        new(InstanceKind.Chestnut, "kastanje", 14, 20, CrownShape.Round, 5, 6.4f, 0.25f, 0x426c2e, 0x4a3828),
        new(InstanceKind.Poplar, "populier", 22, 30, CrownShape.Columnar, 2.2f, 3, 0.15f, 0x6a9352, 0x6c6a5e),
        new(InstanceKind.Willow, "wilg", 8, 14, CrownShape.Weeping, 4.2f, 6, 0.2f, 0x82a35e, 0x5a4a38),
        new(InstanceKind.Birch, "berk", 12, 18, CrownShape.Oval, 2.6f, 3.6f, 0.3f, 0x78a250, 0x8c8778),
        new(InstanceKind.Conifer, "den", 12, 20, CrownShape.Conical, 2.4f, 3.4f, 0.35f, 0x2e4d2a, 0x6a4a30),
        // always summer: no blossom, a dark green with a touch of bronze
        new(InstanceKind.SmallTree, "kers", 6, 9, CrownShape.Round, 3.2f, 4.4f, 0.3f, 0x5a7438, 0x4a3428),
        new(InstanceKind.Alder, "els", 10, 16, CrownShape.Oval, 2.6f, 3.8f, 0.25f, 0x3f6a32, 0x4a443c),
        new(InstanceKind.PollardWillow, "knotwilg", 4, 6, CrownShape.Pollard, 1.8f, 2.4f, 0.45f, 0x7f9f5c, 0x5a4a38),
        new(InstanceKind.FruitTree, "fruitboom", 3.5f, 5.5f, CrownShape.Round, 1.8f, 2.6f, 0.3f, 0x5e8a3e, 0x5a4636),
    ];

    public const int Lime = 0, Plane = 1, Maple = 5, Cherry = 11;

    private static readonly Dictionary<InstanceKind, TreeSpec> ByKind = All.ToDictionary(s => s.Kind);
    public static TreeSpec? Of(InstanceKind kind) => ByKind.GetValueOrDefault(kind);

    /// <summary>A cherry from the map is mostly drawn as another summer species (game/js/greenery.js summerSpecies).</summary>
    public static int Summer(int species, float roll)
    {
        if (species < 0 || species >= All.Length) return Lime;
        if (species != Cherry) return species;
        return roll <= 0.36f ? Lime : roll <= 0.66f ? Maple : roll <= 0.88f ? Plane : Cherry;
    }

    /// <summary>The shape of a tree of this kind and height; roll (0..1) is its own, from its place.</summary>
    public static TreeDims Dims(TreeSpec s, float height, float roll)
    {
        var u = Math.Clamp((height - s.LowHeight) / Math.Max(1, s.HighHeight - s.LowHeight), 0, 1);
        var r = (s.LowRadius + (s.HighRadius - s.LowRadius) * u) * (0.9f + 0.2f * roll);
        var trunk = Math.Max(s.Crown == CrownShape.Pollard ? 1.6f : 2.2f, height * s.Stem);
        // Unlike greenery.js: a tree below the range of its species is young or pruned. With the full radius a 7 m plane
        // would be 10 m wide from head height up, and a square of them one roof over the street.
        if (s.Crown is CrownShape.Round or CrownShape.Oval or CrownShape.Spreading && height < s.LowHeight)
        {
            r = Math.Min(r, height * 0.42f);
            trunk = Math.Max(trunk, Math.Min(3.2f, height * 0.4f));
        }
        var vertical = s.Crown switch
        {
            CrownShape.Columnar or CrownShape.Conical => (height - trunk) * 0.5f,
            CrownShape.Weeping => r * 0.75f,
            CrownShape.Spreading => Math.Min(r * 0.8f, (height - trunk) * 0.5f),
            CrownShape.Oval => Math.Max(r * 1.25f, (height - trunk) * 0.5f),
            _ => Math.Max(r, (height - trunk) * 0.48f),
        };
        if (s.Crown == CrownShape.Weeping) trunk = Math.Max(2.2f, height - 2 * vertical * 0.9f);
        var centre = trunk + vertical * (s.Crown == CrownShape.Weeping ? 0.9f : 0.95f);
        return new TreeDims(height, r, vertical, trunk, 0.22f * (1.2f + u * 0.8f), centre);
    }
}
