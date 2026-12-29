using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Progress;

namespace Gde.Economy;

// Living at home (game/js/thuiskeuze.js, inrichting.js, furniture.js). Multiplayer: per player and local to that
// player's own save; nobody has a say in another's home, there is no host right and nothing is shared.

public sealed record ChooseHomeCommand(PlayerId Player, string Home) : ICommand;
public sealed record BuyFurnitureCommand(PlayerId Player, string Item) : ICommand;
public sealed record PlaceFurnitureCommand(PlayerId Player, string Item, string Spot) : ICommand;
/// <summary>Put the flat-pack bookcase together: yourself, or let your companion do it.</summary>
public sealed record AssembleBookcaseCommand(PlayerId Player, bool Self) : ICommand;

/// <summary>A rectangle on the floor of the flat, metres.</summary>
public readonly record struct FloorBox(double X0, double Z0, double X1, double Z1)
{
    public double X => (X0 + X1) / 2;
    public double Z => (Z0 + Z1) / 2;

    public bool Overlaps(FloorBox o, double margin = 0.05) =>
        X0 < o.X1 + margin && X1 > o.X0 - margin && Z0 < o.Z1 + margin && Z1 > o.Z0 - margin;
}

public sealed record FurnitureDef(string Id, int Price, string[] Spots)
{
    public TextKey Name => new($"eco.furniture.{Id}");
}

public sealed class HomeSystem(WalletSystem wallet) : ISystem
{
    public const string Flat = "flat", Farm = "hoeve", Museum = "museum";

    /// <summary>A desk at home pays on side jobs.</summary>
    public const double DeskBonus = 1.1;

    public static readonly string[] Homes = [Flat, Farm, Museum];

    /// <summary>The story step that opens a home; the flat is always open.</summary>
    public static readonly Dictionary<string, string> Opens = new() { [Farm] = "A1", [Museum] = "F5" };

    public static readonly IReadOnlyList<FurnitureDef> Furniture =
    [
        new("bank", 299, ["s1", "s2", "s3", "s4"]), new("bed", 349, ["d1", "d2", "d3", "d4"]),
        new("lamp", 15, ["h1", "h2", "h3", "h4", "h5"]), new("plant", 9, ["h4", "h1", "h2", "h3", "h5"]),
        new("kast", 49, ["k1", "k2", "k3"]), new("tv", 229, ["t1", "t2", "t3"]), new("bureau", 179, ["b1", "b2", "b3", "b4"]),
        new("prikbord", 19, ["p1"]), new("frituur", 129, ["f1"]),
    ];

    private static readonly Dictionary<string, FloorBox[]> Spots = BuildSpots();

    private static Dictionary<string, FloorBox[]> BuildSpots()
    {
        var spots = new Dictionary<string, FloorBox[]>();
        static FloorBox Around(double x, double z, double halfX, double halfZ) => new(x - halfX, z - halfZ, x + halfX, z + halfZ);
        foreach (var (id, x, z) in new[] { ("h1", 0.6, 4.7), ("h2", 6.3, 0.8), ("h3", 6.3, 4.6), ("h4", 10.5, 4.7), ("h5", 4.0, 5.8) })
            spots[id] = [Around(x, z, 0.27, 0.27)];
        spots["p1"] = [new(0.05, 6.15, 0.2, 7.25)];
        spots["f1"] = [new(8.15, 0.3, 8.65, 0.8)];
        spots["k1"] = [new(0.1, 1.95, 0.66, 3.25)];
        spots["k2"] = [new(0.1, 3.05, 0.66, 4.35)];
        spots["k3"] = [new(4.65, 5.25, 5.95, 5.83)];
        spots["b1"] = [new(9.65, 8.3, 10.95, 8.95)];
        spots["b2"] = [new(8.35, 8.3, 9.65, 8.95)];
        spots["b3"] = [new(1.2, 0.2, 2.5, 0.85)];
        spots["b4"] = [new(4.65, 5.25, 5.95, 5.9)];
        spots["t1"] = [new(2.8, 0.2, 4.6, 1.35)];
        spots["t2"] = [new(5.1, 0.2, 6.9, 1.35)];
        spots["t3"] = [new(1.05, 0.2, 2.85, 1.35)];
        spots["s1"] = [Around(3.7, 3.95, 1.3, 0.6)];
        spots["s2"] = [Around(4.8, 4.6, 1.3, 0.6)];
        spots["s3"] = [Around(6.6, 4.6, 1.3, 0.6)];
        spots["s4"] = [Around(0.6, 2.3, 0.6, 1.3)];
        // two single beds, one per room: the head goes to the south or the north wall
        static FloorBox Bed(double x, bool south) => new(x - 0.475, south ? 6.9 : 5.25, x + 0.475, south ? 8.95 : 7.25);
        spots["d1"] = [Bed(6.6, true), Bed(7.8, true)];
        spots["d2"] = [Bed(6.6, false), Bed(7.8, false)];
        spots["d3"] = [Bed(6.6, true), Bed(7.8, false)];
        spots["d4"] = [Bed(6.6, false), Bed(7.8, true)];
        return spots;
    }

    public static IReadOnlyList<FloorBox> Boxes(string spot) => Spots.GetValueOrDefault(spot) ?? [];

    private sealed class Home
    {
        public string Active = Flat;
        public bool Built;
        public readonly Dictionary<string, string> Placed = new(StringComparer.Ordinal);
    }

    private readonly Dictionary<PlayerId, Home> _homes = [];

    /// <summary>Whether the player finished the story step; set by the game, without it only the flat is open.</summary>
    public Func<PlayerId, string, bool> StepDone { get; set; } = (_, _) => false;

    public string Key => "economy.home";

    private Home Get(PlayerId player)
    {
        if (!_homes.TryGetValue(player, out var h)) _homes[player] = h = new Home();
        return h;
    }

    public bool IsOpen(PlayerId player, string home) => home == Flat || Opens.TryGetValue(home, out var step) && StepDone(player, step);
    public string Active(PlayerId player) => _homes.TryGetValue(player, out var h) && IsOpen(player, h.Active) ? h.Active : Flat;
    public string? SpotOf(PlayerId player, string item) => _homes.TryGetValue(player, out var h) ? h.Placed.GetValueOrDefault(item) : null;

    /// <summary>A spot is free when no other piece of this player stands on it or in the way of it.</summary>
    public bool Fits(PlayerId player, string item, string spot)
    {
        if (!_homes.TryGetValue(player, out var home)) return true;
        foreach (var (other, at) in home.Placed)
        {
            if (other == item) continue;
            if (at == spot) return false;
            foreach (var a in Boxes(spot))
                foreach (var b in Boxes(at))
                    if (a.Overlaps(b)) return false;
        }
        return true;
    }

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case ChooseHomeCommand c:
                if (!Homes.Contains(c.Home) || !IsOpen(c.Player, c.Home)) context.Publish(new Refused(c.Player, Texts.Locked));
                else Get(c.Player).Active = c.Home;
                break;
            case BuyFurnitureCommand c: Buy(c, context); break;
            case PlaceFurnitureCommand c: Place(c, context); break;
            case AssembleBookcaseCommand c when SpotOf(c.Player, "kast") is not null && !Assembled(c.Player):
                Get(c.Player).Built = true;
                if (c.Self) context.Publish(new AchievementEarned(c.Player, "schroefje"));
                break;
        }
    }

    // the lambdas live in their own methods: in Handle they would cost an allocation for every command
    private static FurnitureDef? Piece(string id) => Furniture.FirstOrDefault(f => f.Id == id);

    private void Buy(BuyFurnitureCommand c, SimContext context)
    {
        if (Piece(c.Item) is not { } def) context.Publish(new Refused(c.Player, Texts.Unknown));
        else if (SpotOf(c.Player, c.Item) is not null) context.Publish(new Refused(c.Player, Texts.Owned));
        else if (FreeSpot(c.Player, def) is not { } free) context.Publish(new Refused(c.Player, Texts.Full));
        else if (!wallet.TrySpend(c.Player, def.Price, Texts.Purchase, context)) context.Publish(new Refused(c.Player, Texts.NoMoney));
        else
        {
            Get(c.Player).Placed[c.Item] = free;
            context.Publish(new ItemBought(c.Player, c.Item, def.Price));
            if (Get(c.Player).Placed.Count == Furniture.Count) context.Publish(new AchievementEarned(c.Player, "ingericht"));
        }
    }

    public bool Assembled(PlayerId player) => _homes.TryGetValue(player, out var h) && h.Built;

    private string? FreeSpot(PlayerId player, FurnitureDef def) => def.Spots.FirstOrDefault(s => Fits(player, def.Id, s));

    private void Place(PlaceFurnitureCommand c, SimContext context)
    {
        if (SpotOf(c.Player, c.Item) is null) context.Publish(new Refused(c.Player, Texts.NotOwned));
        else if (Piece(c.Item)!.Spots.Contains(c.Spot) && Fits(c.Player, c.Item, c.Spot)) Get(c.Player).Placed[c.Item] = c.Spot;
        else context.Publish(new Refused(c.Player, Texts.Full));
    }

    /// <summary>A piece of furniture of an old game, on its old spot when that one is free.</summary>
    /// <summary>The home chosen in the old game (thuisstand.js); it counts once the story has opened it.</summary>
    public void ImportActive(PlayerId player, string home)
    {
        if (Homes.Contains(home) && Get(player).Active == Flat) Get(player).Active = home;
    }

    public void Import(PlayerId player, string item, string? spot)
    {
        if (Piece(item) is not { } def || SpotOf(player, item) is not null) return;
        if (spot is null || !def.Spots.Contains(spot) || !Fits(player, item, spot)) spot = FreeSpot(player, def);
        if (spot is not null) Get(player).Placed[item] = spot;
    }

    public void Tick(SimContext context) { }

    public JsonNode Save() => SaveJson.Players(_homes, h =>
    {
        var placed = new JsonObject();
        foreach (var (item, spot) in h.Placed.OrderBy(p => p.Key, StringComparer.Ordinal)) placed[item] = spot;
        return new JsonObject { ["home"] = h.Active, ["placed"] = placed, ["built"] = h.Built };
    });

    public void Load(JsonNode data) => SaveJson.Players(SaveJson.Reparse(data), _homes, o =>
    {
        var h = new Home { Active = SaveJson.String(o["home"]) is { } a && Homes.Contains(a) ? a : Flat, Built = o["built"]?.GetValue<bool>() ?? false };
        foreach (var (item, spot) in o["placed"] as JsonObject ?? [])
            if (SaveJson.String(spot) is { } s && Furniture.Any(f => f.Id == item && f.Spots.Contains(s))) h.Placed[item] = s;
        return h;
    });
}
