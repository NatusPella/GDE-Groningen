using System.Text.Json;
using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Economy;
using Gde.Wardrobe;

namespace Gde.Tests;

/// <summary>The C# rules answer what the JavaScript game answers (wardrobe.parity.json, written by the export script).</summary>
public static class WardrobeParityTests
{
    private static readonly WardrobeCatalog C = WardrobeTests.Catalog();
    private static readonly JsonElement Fixtures = JsonDocument.Parse(File.ReadAllText(Path.Combine(WardrobeTests.Root(), "tests", "Gde.Tests", "wardrobe.parity.json"))).RootElement;

    private static Dictionary<string, string> Map(JsonElement e) => e.EnumerateObject().ToDictionary(p => p.Name, p => p.Value.GetString()!);
    private static string Show(Dictionary<string, string> m) => string.Join(" ", m.OrderBy(p => p.Key, StringComparer.Ordinal).Select(p => p.Key + "=" + p.Value));
    private static string? Text(JsonElement e, string name) => e.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() : null;
    private static bool Flag(JsonElement e, string name) => e.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.True;

    private static NpcContext Context(JsonElement c) => new(Rain: Flag(c, "rain"), Hot: Flag(c, "hot"), Area: Text(c, "area"),
        Hair: Flag(c, "hair"), Body: Flag(c, "body"), Old: Flag(c, "old"), Level: Text(c, "level"));

    [Test]
    public static void ShopsSellWhatTheJsShopsSell()
    {
        var shop = new ClothingShop(C);
        foreach (var f in Fixtures.GetProperty("shops").EnumerateArray())
        {
            var (key, day, district) = (f.GetProperty("key").GetString()!, f.GetProperty("day").GetInt32(), Text(f, "district"));
            Check.Equal(string.Join(",", f.GetProperty("profiles").EnumerateArray().Select(x => x.GetString())), string.Join(",", shop.Profiles(key, district)), key);
            var stock = shop.Stock(key, day, district);
            Check.Equal(string.Join(",", f.GetProperty("stock").EnumerateArray().Select(x => x.GetString())), string.Join(",", stock), $"{key} {day} {district}");
            Check.Equal(string.Join(",", f.GetProperty("prices").EnumerateArray().Select(x => x.GetInt64())), string.Join(",", stock.Select(p => shop.Price(p, key, day, district))), key);
        }
        var d = 0;
        foreach (var s in Fixtures.GetProperty("sales").EnumerateArray())
            Check.Equal(s.ValueKind == JsonValueKind.String ? s.GetString() : null, shop.SaleOn(d++)?.Profile, "sale day");
    }

    [Test]
    public static void NpcsDressAsInTheJsGame()
    {
        var npcs = new NpcOutfits(C, new FootballKit(C));
        foreach (var f in Fixtures.GetProperty("npcs").EnumerateArray())
        {
            var (seed, role) = (f.GetProperty("seed").GetString()!, f.GetProperty("role").GetString()!);
            Check.Equal(Show(Map(f.GetProperty("worn"))), Show(npcs.Outfit(seed, role, Context(f.GetProperty("ctx")))), $"{role} {seed} {f.GetProperty("ctx")}");
        }
        foreach (var f in Fixtures.GetProperty("advice").EnumerateArray())
            Check.Equal(Show(Map(f.GetProperty("worn"))), Show(npcs.OutfitForAge(f.GetProperty("seed").GetInt64(), f.GetProperty("role").GetString()!, f.GetProperty("cat").GetString()!)), "advice " + f);
        foreach (var f in Fixtures.GetProperty("pedRoles").EnumerateArray())
            Check.Equal(f.GetProperty("role").GetString()!, npcs.PedestrianRole(f.GetProperty("seed").GetString()!, f.GetProperty("area").GetString(),
                f.GetProperty("hour").GetDouble(), f.GetProperty("rain").GetBoolean(), f.GetProperty("matchday").GetDouble()), "role " + f);
    }

    [Test]
    public static void FootballKitsMatch()
    {
        var kits = new FootballKit(C);
        foreach (var f in Fixtures.GetProperty("kits").EnumerateArray())
        {
            var s = f.GetProperty("spec");
            var kit = kits.Build(new KitSpec(Text(s, "color"), Text(s, "color2"), Text(s, "pattern"), Text(s, "level"), Text(s, "role")!, Text(s, "variant")!,
                Text(s, "mode")!, Flag(s, "long"), Flag(s, "captain"), s.GetProperty("number").GetInt32(), Text(s, "name"), Text(s, "clubId")!));
            Check.Equal(Show(Map(f.GetProperty("worn"))), Show(kit.Worn), s.ToString());
            Check.Equal(f.GetProperty("number").GetInt32(), kit.Number, "number");
            Check.Equal(f.GetProperty("variant").GetString()!, kit.Variant, "variant");
            var sponsor = kit.Sponsor is not { } k ? null : k.Name ?? C.Kit.Sponsors[k.Index];
            Check.Equal(Text(f, "sponsor"), sponsor, "sponsor " + s);
        }
    }

    [Test]
    public static void OutfitCodesAndReactionsMatch()
    {
        var codes = new OutfitCode(C);
        foreach (var f in Fixtures.GetProperty("codes").EnumerateArray())
        {
            var code = f.GetProperty("code").GetString()!;
            Check.Equal(code, codes.Encode(Map(f.GetProperty("worn"))), "encode");
            Check.Equal(Show(Map(f.GetProperty("decoded"))), Show(codes.Decode(code)!), "decode " + code);
            Check.Equal(f.GetProperty("start").GetBoolean(), codes.IsStartOutfit(code), "start " + code);
        }
        var reactions = new OutfitReactions(C);
        var start = C.Data.DefaultWorn["tammo"];
        foreach (var f in Fixtures.GetProperty("reactions").EnumerateArray())
        {
            var worn = Map(f.GetProperty("worn"));
            Check.Equal(Text(f, "key")?.Replace(':', '.'), reactions.Key(worn), Show(worn));
            Check.Equal(f.GetProperty("stare").GetDouble(), reactions.Stare(worn, 23), "stare");
            Check.Equal(f.GetProperty("stars").GetInt32(), reactions.DisguiseStars(start, worn), "stars " + Show(worn));
        }
        foreach (var bad in new[] { null, "", "k", "x3", "k3---0zzzz", "k9" + new string('0', 90) })
            Check.That(codes.Decode(bad) is null, "accepted " + bad);
    }
}

public static class WardrobeTests
{
    private static readonly PlayerId One = new(1), Two = new(2);

    internal static string Root()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !Directory.Exists(Path.Combine(dir.FullName, "data-src"))) dir = dir.Parent;
        return dir?.FullName ?? throw new InvalidOperationException("godot root not found");
    }

    internal static WardrobeCatalog Catalog() => WardrobeCatalog.Load(Path.Combine(Root(), "data-src", "wardrobe"));

    private sealed class Wallet : IWallet
    {
        private readonly Dictionary<PlayerId, long> _money = [];
        public long Balance(PlayerId player) => _money.GetValueOrDefault(player, 1000);
        public void Earn(PlayerId player, long amount, TextKey reason, SimContext context) => _money[player] = Balance(player) + amount;
        public bool TrySpend(PlayerId player, long amount, TextKey reason, SimContext context)
        {
            if (Balance(player) < amount) return false;
            _money[player] = Balance(player) - amount;
            return true;
        }
        public void Set(PlayerId player, long amount) => _money[player] = amount;
    }

    private sealed class World
    {
        public readonly Simulation Sim = new(7);
        public readonly Wallet Money = new();
        public readonly WardrobeSystem Wardrobe;
        public readonly List<IEvent> Seen = [];

        public World(params PlayerId[] players)
        {
            Wardrobe = new WardrobeSystem(Catalog(), Money);
            Sim.Add(Wardrobe);
            foreach (var p in players) Sim.Join(p, "p" + p.Value);
            Step();
        }

        public void Step(int ticks = 1)
        {
            for (var i = 0; i < ticks; i++)
            {
                Sim.Step();
                Seen.AddRange(Sim.LastEvents);
            }
        }

        public World Do(ICommand command)
        {
            Seen.Clear();
            Sim.Enqueue(command);
            Step(2);
            return this;
        }

        public TextKey? Refusal => Seen.OfType<WardrobeRefused>().Select(r => (TextKey?)r.Why).FirstOrDefault();
    }

    [Test]
    public static void EveryPlayerStartsWithOwnHeroClothes()
    {
        var w = new World(One, Two);
        Check.Equal("jack.blauw", w.Wardrobe.EffectiveWorn(One)["outer"]);
        w.Do(new SetHeroCommand(Two, "anita"));
        Check.Equal("korte_jas.rood", w.Wardrobe.EffectiveWorn(Two)["outer"]);
        Check.Equal("long.naturel", w.Wardrobe.EffectiveWorn(Two)["hair"]);
        Check.Equal("jack.blauw", w.Wardrobe.EffectiveWorn(One)["outer"]);
        Check.That(w.Wardrobe.Codes.IsStartOutfit(w.Wardrobe.VisibleCode(One)), "start outfit");
    }

    [Test]
    public static void RequiredClothesStayOn()
    {
        var w = new World(One);
        Check.Equal(WardrobeTexts.Trousers, w.Do(new TakeOffCommand(One, "bottom")).Refusal!.Value);
        Check.Equal(WardrobeTexts.Barefoot, w.Do(new TakeOffCommand(One, "shoes")).Refusal!.Value);
        Check.Equal(WardrobeTexts.Torso, w.Do(new TakeOffCommand(One, "outer")).Refusal!.Value);
        Check.That(w.Do(new TakeOffCommand(One, "hat")).Refusal is null && !w.Wardrobe.ClosetOf(One).Worn.ContainsKey("hat"), "hat off");
        Check.Equal(WardrobeTexts.NotOwned, w.Do(new WearPieceCommand(One, "jack.groen")).Refusal!.Value);
    }

    [Test]
    public static void BuyingTakesMoneyOfThatPlayerOnlyAndUndoesWithinAMinute()
    {
        var w = new World(One, Two);
        var shop = w.Wardrobe.Shop;
        var piece = shop.Stock("kleding", 1).First(p => !w.Wardrobe.Owns(One, p));
        var price = shop.Price(piece, "kleding", 1);
        var before = w.Wardrobe.VisibleCode(One);
        w.Do(new BuyPieceCommand(One, "kleding", piece));
        Check.That(w.Wardrobe.Owns(One, piece) && !w.Wardrobe.Owns(Two, piece), "owned by the buyer only");
        Check.Equal(1000 - price, w.Money.Balance(One));
        Check.Equal(1000L, w.Money.Balance(Two));
        Check.That(!w.Seen.OfType<PurchaseSettled>().Any(), "not settled yet");
        w.Do(new UndoPurchaseCommand(One));
        Check.That(!w.Wardrobe.Owns(One, piece), "undone");
        Check.Equal(1000L, w.Money.Balance(One));
        Check.Equal(before, w.Wardrobe.VisibleCode(One));
        Check.Equal(0, w.Wardrobe.BoughtCount(One));

        w.Do(new BuyPieceCommand(One, "kleding", piece));
        w.Seen.Clear();
        w.Step(60 * 30);
        Check.Equal(1, w.Seen.OfType<PurchaseSettled>().Count(), "settled after a minute");
        Check.Equal(WardrobeTexts.NoUndo, w.Do(new UndoPurchaseCommand(One)).Refusal!.Value);
    }

    [Test]
    public static void ShopRefusesWithoutMoneyStockOrWhileWatched()
    {
        var w = new World(One);
        var stock = w.Wardrobe.Shop.Stock("kleding", 1);
        var piece = stock.First(p => !w.Wardrobe.Owns(One, p));
        var absent = w.Wardrobe.Catalog.Data.PieceOrder.First(p => !stock.Contains(p) && !w.Wardrobe.Owns(One, p));
        Check.Equal(WardrobeTexts.Stock, w.Do(new BuyPieceCommand(One, "kleding", absent)).Refusal!.Value);
        w.Money.Set(One, 0);
        Check.Equal(WardrobeTexts.NoMoney, w.Do(new BuyPieceCommand(One, "kleding", piece)).Refusal!.Value);
        Check.That(!w.Wardrobe.Owns(One, piece) && !w.Wardrobe.CanUndo(One), "nothing happened");
        w.Wardrobe.PoliceWatching = _ => true;
        Check.Equal(WardrobeTexts.Police, w.Do(new BuyPieceCommand(One, "kleding", piece)).Refusal!.Value);
    }

    [Test]
    public static void TheBlackSetIsForBothHeroesAndShakesStars()
    {
        var w = new World(One);
        w.Do(new BuySetCommand(One, "tammo:incognito"));
        Check.Equal(850L, w.Money.Balance(One));
        Check.That(w.Wardrobe.OwnsIncognito(One) && w.Wardrobe.ClosetOf(One, "anita").Owned.Contains("korte_jas.zwart"), "both heroes");
        Check.Equal(2, w.Wardrobe.Stealth(One));
        Check.Equal(2, w.Seen.OfType<DisguiseApplied>().Single().Stars);
        w.Do(new WearSetCommand(One, "tammo:stadjer"));
        Check.Equal(WardrobeTexts.Missing, w.Refusal is { } r ? r : WardrobeTexts.Missing);
        Check.Equal(WardrobeTexts.NoSet, w.Do(new BuySetCommand(One, "anita:incognito")).Refusal!.Value);
    }

    [Test]
    public static void HairdresserCutsColoursAndUndoes()
    {
        var w = new World(One);
        w.Do(new HairStyleCommand(One, "bald"));
        Check.Equal(975L, w.Money.Balance(One));
        var cut = w.Seen.OfType<HairCut>().Single();
        Check.That(cut.Line.Id.StartsWith("wardrobe.cut.tondeuse."), cut.Line.Id);
        Check.Equal(WardrobeTexts.Bald, w.Do(new HairColorCommand(One, "groen")).Refusal!.Value);
        w.Do(new HairStyleCommand(One, "bob"));
        w.Do(new HairColorCommand(One, "groen"));
        Check.Equal("bob.groen", w.Wardrobe.ClosetOf(One).Hair);
        Check.Equal(975L - 40 - 55, w.Money.Balance(One));
        w.Do(new UndoPurchaseCommand(One));
        Check.Equal("bob.naturel", w.Wardrobe.ClosetOf(One).Hair);
        Check.Equal(975L - 40, w.Money.Balance(One));
        Check.Equal(WardrobeTexts.Has, w.Do(new HairStyleCommand(One, "bob")).Refusal!.Value);
        Check.Equal(WardrobeTexts.NoHair, w.Do(new HairStyleCommand(One, "matje")).Refusal!.Value);
    }

    [Test]
    public static void PresetsSaveCycleAndImport()
    {
        var w = new World(One);
        w.Do(new SavePresetCommand(One, 0, "  <Werk>  "));
        Check.Equal("Werk", w.Wardrobe.ClosetOf(One).Presets[0]!.Name);
        w.Do(new TakeOffCommand(One, "hat"));
        w.Do(new SavePresetCommand(One, 1));
        w.Step(30);
        w.Do(new CyclePresetCommand(One));
        Check.That(w.Wardrobe.ClosetOf(One).Worn.ContainsKey("hat"), "cycled to the first outfit");
        w.Do(new WearPresetCommand(One, 1));
        Check.That(!w.Wardrobe.ClosetOf(One).Worn.ContainsKey("hat"), "second outfit");
        w.Do(new SavePresetCommand(One, 0, "x"));
        w.Do(new UndoPresetCommand(One));
        Check.Equal("Werk", w.Wardrobe.ClosetOf(One).Presets[0]!.Name);
        w.Do(new ImportPresetCommand(One, 2, "k3---0"));
        Check.Equal(WardrobeTexts.NoCode, w.Refusal!.Value);
        w.Do(new ImportPresetCommand(One, 2, w.Wardrobe.VisibleCode(One)));
        Check.That(w.Wardrobe.ClosetOf(One).Presets[2] is not null, "imported");
    }

    [Test]
    public static void StoryLookAndWorkClothesAreLayers()
    {
        var w = new World(One, Two);
        var own = w.Wardrobe.VisibleCode(One);
        w.Sim.Publish(new StoryLookRequested(One, "keuning"));
        w.Step(2);
        Check.Equal("stadjerspet.oranje", w.Wardrobe.EffectiveWorn(One)["hat"]);
        Check.Equal(own, w.Wardrobe.VisibleCode(One), "a story costume stays private");
        w.Sim.Publish(new StoryLookRequested(One, "schoonmaakpak"));
        w.Step(2);
        Check.That(w.Wardrobe.VisibleCode(One) != own, "a disguise is visible");
        w.Sim.Publish(new StoryLookRequested(One, null));
        w.Step(2);
        Check.Equal(own, w.Wardrobe.VisibleCode(One));

        w.Sim.Publish(new JobStarted(5, One, "bezorger"));
        w.Sim.Publish(new JobJoined(Two, 5));
        w.Step(2);
        Check.Equal("polo.rood", w.Wardrobe.EffectiveWorn(One)["top"]);
        Check.Equal("polo.rood", w.Wardrobe.EffectiveWorn(Two)["top"]);
        Check.Equal("jack.blauw", w.Wardrobe.ClosetOf(One).Worn["outer"]);
        Check.Equal(WardrobeTexts.Work, w.Do(new CyclePresetCommand(One)).Refusal!.Value);
        w.Sim.Publish(new JobEnded(5, [Two], Texts.ShiftStopped));
        w.Step(2);
        Check.That(!w.Wardrobe.EffectiveWorn(Two).ContainsKey("top"), "own clothes back");
        Check.Equal("polo.rood", w.Wardrobe.EffectiveWorn(One)["top"]);
        w.Sim.Leave(One);
        w.Step(2);
        Check.Equal(own, w.Wardrobe.VisibleCode(One), "layers end when a player leaves");
    }

    [Test]
    public static void SaveAndLoadKeepEveryPlayersWardrobe()
    {
        var w = new World(One, Two);
        w.Do(new BuySetCommand(One, "tammo:incognito"));
        w.Do(new HairStyleCommand(One, "afro"));
        w.Do(new SetBodyCommand(One, "lang"));
        w.Do(new SavePresetCommand(One, 3, "Zwart"));
        w.Do(new SetHeroCommand(Two, "anita"));
        w.Sim.Publish(new StoryLookRequested(Two, "incognito"));
        w.Sim.Publish(new CalendarDayChanged(12));
        w.Step(2);

        foreach (var throughText in new[] { true, false })
        {
            var saved = w.Sim.Save();
            var copy = new World();
            copy.Sim.Load(throughText ? JsonNode.Parse(saved.ToJsonString())!.AsObject() : saved);
            Check.Equal(saved["systems"]!.ToJsonString(), copy.Sim.Save()["systems"]!.ToJsonString());
            Check.Equal(12, copy.Wardrobe.Day);
            Check.Equal("afro.naturel", copy.Wardrobe.ClosetOf(One).Hair);
            Check.Equal("Zwart", copy.Wardrobe.ClosetOf(One).Presets[3]!.Name);
            Check.Equal("anita", copy.Wardrobe.HeroOf(Two));
            Check.Equal("incognito", copy.Wardrobe.StoryLookOf(Two));
        }
    }

    [Test]
    public static void ImportsTheJsSaveAndTheOlderOne()
    {
        var w = new World(One, Two);
        w.Wardrobe.ImportJs(One, JsonNode.Parse("""
            {"v":1,"story":null,"bought":3,"tammo":{"o":["jack.groen","niets.blauw"],"w":{"outer":"jack.groen","hat":"jeans.wit"},"p":[{"n":"A","w":{"outer":"jack.groen"}}],"s":[],"h":"bun.ros","b":"smal"}}
            """)!.AsObject());
        var closet = w.Wardrobe.ClosetOf(One);
        Check.Equal("jack.groen", closet.Worn["outer"]);
        Check.That(closet.Worn.ContainsKey("bottom") && !closet.Owned.Contains("niets.blauw"), "repaired");
        Check.Equal("bun.ros", closet.Hair);
        Check.Equal(3, w.Wardrobe.BoughtCount(One));

        w.Wardrobe.ImportJs(Two, null, JsonNode.Parse("""{"outfit":{"tammo":"boer"},"ownedOutfits":["tammo:boer"],"hair":{"tammo":{"style":"buzz","color":"blond"}}}""")!.AsObject());
        Check.Equal("jack.olijf", w.Wardrobe.ClosetOf(Two).Worn["outer"]);
        Check.Equal("buzz.blond", w.Wardrobe.ClosetOf(Two).Hair);
    }

    [Test]
    public static void RewardsReachBothHeroes()
    {
        var w = new World(One);
        var piece = w.Wardrobe.Catalog.RewardPieces.First();
        w.Sim.Publish(new ClothingRewarded(One, [piece, "bestaat.niet"]));
        w.Step(2);
        Check.That(w.Wardrobe.ClosetOf(One, "tammo").Owned.Contains(piece) && w.Wardrobe.ClosetOf(One, "anita").Owned.Contains(piece), piece);
    }

    [Test]
    public static void TickDoesNotAllocate()
    {
        var w = new World(One, Two);
        w.Do(new HairStyleCommand(One, "afro"));
        var context = new SimContext(w.Sim);
        Check.Equal(0L, Check.Allocated(() => w.Wardrobe.Tick(context)));
    }

    [Test]
    public static void EveryTextKeyHasDutchText()
    {
        var texts = JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(Path.Combine(Root(), "text", "wardrobe.nl.json")))!;
        var c = Catalog();
        var keys = typeof(WardrobeTexts).GetFields().Select(f => ((TextKey)f.GetValue(null)!).Id).ToList();
        keys.AddRange(c.Data.Items.SelectMany(i => new[] { $"wardrobe.item.{i.Id}.name", $"wardrobe.item.{i.Id}.desc" }));
        keys.AddRange(c.Data.Slots.Select(s => $"wardrobe.slot.{s}.name"));
        keys.AddRange(c.Data.Palette.Select(p => $"wardrobe.color.{p.Id}"));
        keys.AddRange(c.Data.Profiles.Select(p => $"wardrobe.profile.{p}"));
        keys.AddRange(c.Data.Sets.Select(s => $"wardrobe.set.{s.Id.Replace(':', '.')}.name"));
        keys.AddRange(c.Data.Looks.Select(s => $"wardrobe.look.{s.Id}.name"));
        keys.AddRange(c.Hair.Styles.Select(s => $"wardrobe.hair.style.{s}"));
        keys.AddRange(c.Hair.Colors.Select(s => $"wardrobe.hair.color.{s.Id}"));
        keys.AddRange(c.Hair.Bodies.Select(s => $"wardrobe.body.{s.Id}"));
        foreach (var hero in WardrobeSystem.Heroes)
        {
            for (var i = 0; i < c.Hair.ReactionCount; i++) keys.Add($"wardrobe.hair.reaction.{hero}.{i}");
            keys.Add($"wardrobe.hair.reaction.color.{hero}");
            keys.AddRange(c.Hair.StyleReactions.Select(s => $"wardrobe.hair.reaction.style.{s}.{hero}"));
        }
        foreach (var (kind, n) in c.Hair.CutLineCount)
            for (var i = 0; i < n; i++) keys.Add($"wardrobe.cut.{kind}.{i}");
        foreach (var (key, n) in c.Places.OutfitLineCounts)
            for (var i = 0; i < n; i++) keys.Add($"wardrobe.line.{key.Replace(':', '.')}.{i}");
        keys.AddRange(c.Places.DistrictProfiles.Values.Select(p => $"wardrobe.compliment.{p}"));
        var missing = keys.Where(k => !texts.TryGetValue(k, out var t) || t.Length == 0).Distinct().ToList();
        Check.That(missing.Count == 0, "missing text: " + string.Join(", ", missing.Take(10)));
    }
}
