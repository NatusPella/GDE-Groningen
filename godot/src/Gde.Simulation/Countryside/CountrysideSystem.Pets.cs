using Gde.Saving;
using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Countryside;

/// <summary>Pets and the animal book, both per player (dierenbezit.js, petfollow.js).</summary>
public sealed partial class CountrysideSystem
{
    public const int Neglected = 25, NewPetCare = 60;
    private const double Behind = 1.8, Aside = 0.9, PetWalk = 1.1, PetRun = 5.2, Jump = 35, StrokeAfter = 3, StrokeRadius = 2.8;

    private sealed class Pet
    {
        public AnimalKind Kind;
        public int Care, StrokedDay;
        public Animal? Body;
        public double Beside;
    }

    private sealed class Keeper
    {
        public readonly List<Pet> Pets = [];
        public int Day;
        /// <summary>Bit per <see cref="AnimalKind"/> in the player's animal book.</summary>
        public int Seen;
    }

    private readonly Dictionary<PlayerId, Keeper> _keepers = [];

    /// <summary>The wallet is optional: without it pets are free, as in a test world.</summary>
    public IWallet? Wallet { get; init; }

    public int CareOf(PlayerId player, AnimalKind kind) => _keepers.GetValueOrDefault(player)?.Pets.Find(p => p.Kind == kind)?.Care ?? -1;

    public bool HasSeen(PlayerId player, AnimalKind kind) => _keepers.TryGetValue(player, out var k) && (k.Seen & 1 << (int)kind) != 0;

    private Keeper KeeperOf(PlayerId player)
    {
        if (!_keepers.TryGetValue(player, out var keeper)) _keepers[player] = keeper = new Keeper { Day = _environment.Day };
        return keeper;
    }

    private static TextKey Text(string id) => new(id);

    private void Adopt(AdoptPetCommand c, SimContext context)
    {
        if (c.Kind is not (AnimalKind.Dog or AnimalKind.Cat)) return;
        var keeper = KeeperOf(c.Player);
        if (keeper.Pets.Exists(p => p.Kind == c.Kind))
        {
            context.Publish(new CountrysideNotice(c.Player, Text("countryside.pet.full")));
            return;
        }
        var spec = c.Kind == AnimalKind.Dog ? _data.Dog : _data.Cat;
        if (Wallet is not null && !Wallet.TrySpend(c.Player, spec.Price, Text("countryside.money.adopt"), context))
        {
            context.Publish(new CountrysideNotice(c.Player, Text("countryside.pet.no_money")));
            return;
        }
        keeper.Pets.Add(new Pet { Kind = c.Kind, Care = NewPetCare });
        context.Publish(new CountrysideNotice(c.Player, Text("countryside.pet.adopted")));
    }

    private void Care(CarePetCommand c, SimContext context)
    {
        if (!_keepers.TryGetValue(c.Player, out var keeper) || keeper.Pets.Find(p => p.Kind == c.Kind) is not { Care: < 100 } pet) return;
        var spec = c.Kind == AnimalKind.Dog ? _data.Dog : _data.Cat;
        if (Wallet is not null && !Wallet.TrySpend(c.Player, spec.Care, Text("countryside.money.care"), context))
        {
            context.Publish(new CountrysideNotice(c.Player, Text("countryside.pet.no_money")));
            return;
        }
        pet.Care = 100;
        context.Publish(new CountrysideNotice(c.Player, Text("countryside.pet.cared")));
    }

    private void HidePets(PlayerId player)
    {
        if (!_keepers.TryGetValue(player, out var keeper)) return;
        foreach (var pet in keeper.Pets)
        {
            if (pet.Body is { } body) body.Gone = true;
            pet.Body = null;
        }
    }

    private void TickPets(SimContext context)
    {
        for (var i = 0; i < _players.Count; i++)
        {
            var p = _players[i];
            if (!_keepers.TryGetValue(p.Id, out var keeper)) continue;
            var day = _environment.Day;
            if (keeper.Day < 0) keeper.Day = day;
            // care drops by 10 per calendar day
            if (day > keeper.Day)
            {
                var days = Math.Min(30, day - keeper.Day);
                foreach (var pet in keeper.Pets)
                {
                    var before = pet.Care;
                    pet.Care = Math.Max(0, pet.Care - 10 * days);
                    if (before >= Neglected && pet.Care < Neglected) context.Publish(new CountrysideNotice(p.Id, Text("countryside.pet.neglected")));
                }
                keeper.Day = day;
            }
            for (var k = 0; k < keeper.Pets.Count; k++) Follow(keeper.Pets[k], p, k % 2 == 0 ? 1 : -1, context);
        }
    }

    private void Follow(Pet pet, in Seen p, int side, SimContext context)
    {
        // neglected pets stay at home; in a vehicle they wait and are there again when you get out
        if (pet.Care < Neglected || p.InVehicle)
        {
            if (pet.Body is { } gone) gone.Gone = true;
            pet.Body = null;
            return;
        }
        var heading = Math.PI / 2;
        if (context.Find(p.Id) is { } player) heading = player.Heading;
        double tx = p.X - Math.Cos(heading) * Behind + Math.Cos(heading + Math.PI / 2) * Aside * side;
        double ty = p.Y - Math.Sin(heading) * Behind + Math.Sin(heading + Math.PI / 2) * Aside * side;
        if (pet.Body is not { Gone: false } a)
        {
            pet.Body = a = Take(pet.Kind, tx, ty, context.Random);
            (a.Owner, a.Heading) = (p.Id, heading);
        }
        else if (Distance(a.X, a.Y, p.X, p.Y) > Jump) (a.X, a.Y, a.Speed, a.Timer) = (tx, ty, 0, 0);
        var dt = context.Delta;
        var d = Distance(a.X, a.Y, tx, ty);
        var want = d <= 0.7 ? 0 : d > 6 ? PetRun : d > 2.5 ? Math.Min(PetRun, PetWalk + (d - 2.5) * 1.3) : PetWalk * Math.Min(1, d / 1.5);
        a.Speed += (want - a.Speed) * Math.Min(1, dt * 4);
        if (a.Speed < 0.05 && want == 0) a.Speed = 0;
        if (a.Speed > 0)
        {
            var step = Math.Min(d, a.Speed * dt);
            var angle = Math.Atan2(ty - a.Y, tx - a.X);
            (a.X, a.Y) = (a.X + Math.Cos(angle) * step, a.Y + Math.Sin(angle) * step);
            Steer(a, tx, ty, 6, dt);
        }
        // the timer counts how long it has stood still: after six seconds it sits
        a.Timer = a.Speed > 0.05 ? 0 : a.Timer + dt;
        a.State = a.Speed > 0.05 ? AnimalState.Walk : a.Timer > 6 ? AnimalState.Rest : AnimalState.Watch;

        var beside = Distance(a.X, a.Y, p.X, p.Y) < StrokeRadius && p.Speed <= 0.2;
        pet.Beside = !beside ? 0 : pet.Beside + dt;
        if (pet.Beside < StrokeAfter || pet.StrokedDay == _environment.Day) return;
        pet.StrokedDay = _environment.Day;
        pet.Care = Math.Min(100, pet.Care + 10);
        context.Publish(new CountrysideNotice(p.Id, Text(pet.Kind == AnimalKind.Dog ? "countryside.pet.stroked.dog" : "countryside.pet.stroked.cat")));
    }

    private void Discover(SimContext context)
    {
        for (var i = 0; i < _players.Count; i++)
        {
            var p = _players[i];
            foreach (var a in _animals)
            {
                if (a.Owner is not null || Math.Abs(a.X - p.X) > 9 || Math.Abs(a.Y - p.Y) > 9) continue;
                var bit = 1 << (int)a.Kind;
                var keeper = KeeperOf(p.Id);
                if ((keeper.Seen & bit) != 0) continue;
                keeper.Seen |= bit;
                context.Publish(new AnimalDiscovered(p.Id, a.Kind, NameOf(a.Kind)));
            }
        }
    }

    private static readonly TextKey[] Names = Enum.GetNames<AnimalKind>().Select(n => new TextKey($"countryside.animal.{n.ToLowerInvariant()}")).ToArray();

    public static TextKey NameOf(AnimalKind kind) => Names[(int)kind];

    public JsonNode Save()
    {
        var players = new JsonObject();
        foreach (var (id, keeper) in _keepers)
        {
            var pets = new JsonArray();
            foreach (var pet in keeper.Pets) pets.Add(new JsonObject { ["kind"] = pet.Kind.ToString(), ["care"] = pet.Care, ["stroked"] = pet.StrokedDay });
            players[id.Value.ToString()] = new JsonObject { ["day"] = keeper.Day, ["seen"] = keeper.Seen, ["pets"] = pets };
        }
        return new JsonObject { ["players"] = players };
    }

    /// <summary>A cat or dog of the old game (dierenbezit.js).</summary>
    public void ImportPet(PlayerId player, AnimalKind kind, int care)
    {
        if (kind is not (AnimalKind.Dog or AnimalKind.Cat)) return;
        // -1: care counts from the first day seen here, not from the old calendar
        if (!_keepers.TryGetValue(player, out var keeper)) _keepers[player] = keeper = new Keeper { Day = -1 };
        if (!keeper.Pets.Exists(p => p.Kind == kind)) keeper.Pets.Add(new Pet { Kind = kind, Care = Math.Clamp(care, 0, 100) });
    }

    public void Adopt(PlayerId player, JsonObject share)
    {
        if (_keepers.TryGetValue(player, out var old))
            foreach (var pet in old.Pets)
                if (pet.Body is { } body) body.Gone = true;
        _keepers[player] = ReadKeeper(JsonNode.Parse(share.ToJsonString())!);
    }

    private static Keeper ReadKeeper(JsonNode node)
    {
        var keeper = new Keeper { Day = node["day"].Int(), Seen = node["seen"].Int() };
        foreach (var pet in node["pets"].Items())
            if (Enum.TryParse<AnimalKind>(pet["kind"].Text(), out var kind))
                keeper.Pets.Add(new Pet { Kind = kind, Care = pet["care"].Int(), StrokedDay = pet["stroked"].Int() });
        return keeper;
    }

    public void Load(JsonNode data)
    {
        foreach (var keeper in _keepers.Values)
        foreach (var pet in keeper.Pets)
            if (pet.Body is { } body) body.Gone = true;
        _keepers.Clear();
        foreach (var (id, node) in data["players"] as JsonObject ?? [])
        {
            if (node is not JsonObject || !int.TryParse(id, out var number)) continue;
            _keepers[new PlayerId(number)] = ReadKeeper(node);
        }
    }
}
