using System.Text.Json;
using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Economy;
using Gde.Wardrobe;

namespace Gde.Tests;

public static class WardrobeTests
{
    private static readonly PlayerId One = new(1), Two = new(2);
    private const string Shop = "Zomerzolder|120,-44";

    private static string Root()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !File.Exists(Path.Combine(dir.FullName, "Directory.Build.props"))) dir = dir.Parent;
        return dir?.FullName ?? throw new InvalidOperationException("godot root not found");
    }

    private static readonly Lazy<WardrobeCatalog> Data = new(() => WardrobeCatalog.Load(Path.Combine(Root(), "data-src", "wardrobe")));
    private static WardrobeCatalog Catalog => Data.Value;

    private sealed class World
    {
        public readonly Simulation Sim = new(seed: 5);
        public readonly EconomyModule Economy;
        public readonly WardrobeSystem Wardrobe;
        public readonly List<IEvent> Events = [];
        public bool Closed;

        public World(params PlayerId[] players)
        {
            Economy = EconomyModule.AddTo(Sim, EconomyCatalog.Load(Path.Combine(Root(), "data-src", "economy")));
            Wardrobe = new WardrobeSystem(Catalog, Economy.Wallet, () => 1, shopsClosedFor: _ => Closed);
            Sim.Add(Wardrobe);
            foreach (var p in players) Sim.Join(p, "speler " + p.Value);
            Step();
        }

        public long Money(PlayerId p) => Economy.Wallet.Balance(p);

        public void Step()
        {
            Events.Clear();
            for (var i = 0; i < 2; i++)
            {
                Sim.Step();
                Events.AddRange(Sim.LastEvents);
            }
        }

        public void Do(ICommand command)
        {
            Sim.Enqueue(command);
            Step();
        }

        public void Happen(IEvent happened)
        {
            Sim.Publish(happened);
            Step();
        }

        public void Give(PlayerId p, long amount) => Happen(new SharedReward([p], amount, Gde.Economy.Texts.Sale));

        public bool Refused(TextKey why) => Events.OfType<WardrobeRefused>().Any(r => r.Why == why);

        public string Worn(PlayerId p, string slot) => Wardrobe.EffectiveWorn(p).GetValueOrDefault(slot, "");

        /// <summary>First piece in today's stock the player does not own, of this slot.</summary>
        public string ForSale(PlayerId p, string slot) => Wardrobe.Stock(Shop).First(x => Catalog.SlotOf(x) == slot && !Wardrobe.Owned(p).Contains(x));

        public World Reload()
        {
            var next = new World();
            next.Sim.Load(JsonNode.Parse(Sim.Save().ToJsonString())!.AsObject());
            foreach (var p in next.Sim.Players.ToArray()) next.Sim.Join(p.Id, p.Name);
            next.Step();
            return next;
        }
    }

    private static JsonNode Golden() => JsonNode.Parse(File.ReadAllText(Path.Combine(Root(), "data-src", "wardrobe", "golden.json")))!;

    private static Dictionary<string, string> Map(JsonNode node) => node.AsObject().ToDictionary(p => p.Key, p => p.Value!.ToString());

    [Test]
    public static void StockAndPricesMatchTheJavaScriptGame()
    {
        foreach (var g in Golden()["shops"]!.AsArray())
        {
            var (shop, day, area) = (g!["shop"]!.ToString(), g["day"]!.GetValue<int>(), g["neighbourhood"]?.ToString());
            var stock = ShopStock.Stock(Catalog, shop, day, area).Order(StringComparer.Ordinal).ToList();
            Check.Equal(string.Join(",", g["stock"]!.AsArray().Select(x => x!.ToString()).Order(StringComparer.Ordinal)), string.Join(",", stock), $"{shop} {day} {area}");
            var prices = stock.Select(p => ShopStock.Price(Catalog, p, shop, day, area));
            var expected = g["stock"]!.AsArray().Select(x => x!.ToString()).Zip(g["prices"]!.AsArray().Select(x => x!.GetValue<int>()))
                .OrderBy(x => x.First, StringComparer.Ordinal).Select(x => x.Second);
            Check.Equal(string.Join(",", expected), string.Join(",", prices), $"prices {shop} {day}");
        }
    }

    [Test]
    public static void CodesAndRandomAppearanceMatchTheJavaScriptGame()
    {
        var golden = Golden();
        foreach (var g in golden["outfits"]!.AsArray())
        {
            var worn = Map(g!["worn"]!);
            var code = g["code"]!.ToString();
            Check.Equal(code, Codes.EncodeOutfit(Catalog, worn));
            Check.Equal(code, Codes.EncodeOutfit(Catalog, Codes.DecodeOutfit(Catalog, code)!));
        }
        foreach (var g in golden["appearances"]!.AsArray())
        {
            var hero = g!["character"]!.ToString() == "anita" ? Hero.Anita : Hero.Tammo;
            var random = Appearance.Random(Catalog, hero, g["seed"]!.GetValue<int>());
            foreach (var (field, value) in Map(g["values"]!)) Check.Equal(value, random[field], field);
            var code = g["code"]!.ToString();
            Check.Equal(code, Codes.EncodeAppearance(Catalog, random));
            Check.Equal(code, Codes.EncodeAppearance(Catalog, Codes.DecodeAppearance(Catalog, code, hero)!));
        }
        foreach (var bad in (string?[])[null, "", "x", "k", "k3", "u1", "u1!!!!!!!!!!!!!!"])
        {
            Check.That(Codes.DecodeOutfit(Catalog, bad) is null, $"outfit {bad}");
            Check.That(Codes.DecodeAppearance(Catalog, bad, Hero.Tammo) is null, $"appearance {bad}");
        }
    }

    [Test]
    public static void BuyingCostsTheListPriceAndPutsItOn()
    {
        var w = new World(One, Two);
        w.Give(One, 500);
        var (money, other, piece) = (w.Money(One), w.Money(Two), w.ForSale(One, "top"));
        var price = w.Wardrobe.Price(piece, Shop);
        w.Do(new BuyClothesCommand(One, Shop, [piece]));
        Check.Equal(money - price, w.Money(One));
        Check.Equal(other, w.Money(Two), "other player");
        Check.Equal(piece, w.Worn(One, "top"));
        Check.That(!w.Wardrobe.Owned(Two).Contains(piece), "wardrobe is per player");
        w.Do(new BuyClothesCommand(One, Shop, [piece]));
        Check.That(w.Refused(Gde.Wardrobe.Texts.Owned), "bought twice");
        w.Do(new BuyClothesCommand(One, Shop, ["koksjas.wit"]));
        Check.That(w.Refused(Gde.Wardrobe.Texts.NotSold), "npc clothes");
    }

    [Test]
    public static void NoMoneyOrPoliceAtTheDoorBuysNothing()
    {
        var w = new World(One);
        w.Happen(new PlayerArrested(One, 5));
        while (w.Money(One) > 0) w.Economy.Wallet.Charge(One, w.Money(One), Gde.Economy.Texts.Fine, new SimContext(w.Sim));
        var piece = w.ForSale(One, "top");
        w.Do(new BuyClothesCommand(One, Shop, [piece]));
        Check.That(w.Refused(Gde.Wardrobe.Texts.NoMoney), "no money");
        Check.That(!w.Wardrobe.Owned(One).Contains(piece), "not owned");
        w.Closed = true;
        w.Do(new CutHairCommand(One, "mohawk", "naturel"));
        Check.That(w.Refused(Gde.Wardrobe.Texts.Closed), "closed");
    }

    [Test]
    public static void PurchaseCanBeUndoneForAMinuteThenSettles()
    {
        var w = new World(One);
        w.Give(One, 500);
        var (money, piece, before) = (w.Money(One), w.ForSale(One, "top"), Codes.EncodeOutfit(Catalog, w.Wardrobe.OwnOutfit(One)));
        w.Do(new BuyClothesCommand(One, Shop, [piece]));
        Check.That(w.Wardrobe.UndoSecondsLeft(One, w.Sim.TickCount) > 59, "window");
        w.Do(new UndoPurchaseCommand(One));
        Check.Equal(money, w.Money(One));
        Check.That(!w.Wardrobe.Owned(One).Contains(piece), "gone");
        Check.Equal(before, Codes.EncodeOutfit(Catalog, w.Wardrobe.OwnOutfit(One)));

        w.Do(new BuyClothesCommand(One, Shop, [piece]));
        var settled = false;
        for (var i = 0; i < 1900; i++)
        {
            w.Sim.Step();
            settled |= w.Sim.LastEvents.OfType<PurchaseSettled>().Any();
        }
        Check.That(settled, "settled");
        w.Do(new UndoPurchaseCommand(One));
        Check.That(w.Refused(Gde.Wardrobe.Texts.NoUndo), "too late");
    }

    [Test]
    public static void SetCostsOnlyWhatIsMissing()
    {
        var w = new World(One);
        w.Give(One, 500);
        var set = Catalog.Set("tammo:stadjer")!;
        var incognito = Catalog.Set("tammo:incognito")!;
        var (money, price) = (w.Money(One), w.Wardrobe.SetPrice(One, incognito));
        w.Do(new BuySetCommand(One, "anita:incognito"));
        Check.That(w.Refused(Gde.Wardrobe.Texts.NotSold), "other character's set");
        w.Do(new BuySetCommand(One, incognito.Id));
        w.Do(new UndoPurchaseCommand(One));
        w.Do(new ChooseHeroCommand(One, Hero.Anita));
        Check.That(!w.Wardrobe.Owned(One).Contains("korte_jas.zwart"), "undo takes the second wardrobe's pieces too");
        w.Do(new ChooseHeroCommand(One, Hero.Tammo));
        w.Do(new BuySetCommand(One, incognito.Id));
        Check.Equal(money - price, w.Money(One));
        Check.Equal(2, w.Wardrobe.Stealth(One));
        Check.That(w.Events.OfType<Disguised>().Any(d => d.Stars == 2), "disguise");
        w.Do(new ChooseHeroCommand(One, Hero.Anita));
        Check.That(Catalog.Set("anita:incognito")!.Pieces.All(w.Wardrobe.Owned(One).Contains), "bought for both");
        Check.That(w.Wardrobe.SetPrice(One, set) > 0, "her wardrobe is her own");
    }

    [Test]
    public static void TheCompanionWearsTheirOwnClothes()
    {
        var w = new World(One);
        var hers = w.Wardrobe.WornBy(One, Hero.Anita);
        foreach (var (slot, piece) in Catalog.Data.DefaultWorn["anita"]) Check.Equal(piece, hers[slot], slot);
        w.Do(new ChooseHeroCommand(One, Hero.Anita));
        // summer: the jacket hangs at home until the player puts it on
        w.Do(new WearPieceCommand(One, "korte_jas.rood"));
        w.Do(new TakeOffCommand(One, "bottom"));
        w.Do(new ChooseHeroCommand(One, Hero.Tammo));
        Check.Equal(w.Wardrobe.WornBy(One, Hero.Anita)["outer"], "korte_jas.rood");
        w.Do(new TakeOffCommand(One, "hat"));
        w.Do(new ChooseHeroCommand(One, Hero.Anita));
        Check.That(!w.Wardrobe.WornBy(One, Hero.Tammo).ContainsKey("hat"), "what was taken off stays off as companion");
    }

    [Test]
    public static void RequiredClothesStayOn()
    {
        var w = new World(One);
        w.Do(new TakeOffCommand(One, "shoes"));
        Check.That(w.Refused(Gde.Wardrobe.Texts.Shoes), "shoes");
        w.Do(new TakeOffCommand(One, "bottom"));
        Check.That(w.Refused(Gde.Wardrobe.Texts.Bottom), "bottom");
        w.Do(new WearPieceCommand(One, "jack.blauw"));
        w.Do(new TakeOffCommand(One, "top"));
        w.Do(new TakeOffCommand(One, "outer"));
        Check.That(w.Refused(Gde.Wardrobe.Texts.Torso), "only jacket");
        w.Do(new TakeOffCommand(One, "hat"));
        Check.Equal("", w.Worn(One, "hat"));
        w.Do(new WearPieceCommand(One, "stadjerspet.roest"));
        Check.Equal("stadjerspet.roest", w.Worn(One, "hat"));
        w.Do(new WearPieceCommand(One, "colbert.zwart"));
        Check.That(w.Refused(Gde.Wardrobe.Texts.NotOwned), "not owned");
    }

    [Test]
    public static void BarberChargesStyleAndColourAndHomeOnlyRestyles()
    {
        var w = new World(One);
        w.Give(One, 500);
        var money = w.Money(One);
        w.Do(new StyleHairCommand(One, "mohawk", "naturel"));
        Check.That(w.Refused(Gde.Wardrobe.Texts.NoHair), "not had");
        w.Do(new CutHairCommand(One, "mohawk", "groen"));
        Check.Equal(money - 40 - 55, w.Money(One));
        var cut = w.Events.OfType<HairCut>().Single();
        Check.Equal("mohawk.groen", cut.Hair);
        w.Do(new CutHairCommand(One, "bald", "blauw"));
        Check.That(w.Refused(Gde.Wardrobe.Texts.Bald), "bald");
        w.Do(new CloseShopCommand(One));
        w.Do(new StyleHairCommand(One, "short", "naturel"));
        w.Do(new StyleHairCommand(One, "mohawk", "groen"));
        Check.Equal("mohawk.groen", w.Worn(One, "hair"));
        w.Do(new CutHairCommand(One, "bald", "groen"));
        Check.Equal(money - 95 - 25, w.Money(One));
        w.Do(new UndoPurchaseCommand(One));
        Check.Equal("mohawk.groen", w.Worn(One, "hair"));
        Check.Equal(money - 95, w.Money(One));
    }

    [Test]
    public static void CharacterCreatorWorksOncePerCharacter()
    {
        var w = new World(One, Two);
        var values = new Dictionary<string, string> { ["haarstijl"] = "curly", ["haarkleur"] = "ros", ["gezicht"] = "snor", ["huid"] = "koffie", ["bouw"] = "breed", ["lengte"] = "9" };
        var colors = new Dictionary<string, string> { ["outer"] = "groen" };
        Check.That(w.Wardrobe.AppearanceCode(One) is null, "no code yet");
        w.Do(new CreateCharacterCommand(One, Hero.Tammo, values, colors));
        Check.Equal("curly.ros", w.Worn(One, "hair"));
        Check.Equal("breed", w.Worn(One, "body"));
        Check.Equal("snor.natuur", w.Worn(One, "face"));
        Check.Equal("jack.groen", w.Worn(One, "outer"));
        Check.Equal("0", w.Wardrobe.AppearanceOf(One)["lengte"]);
        Check.That(w.Wardrobe.AppearanceCode(One)!.Length == 16, "code");
        Check.Equal("short.naturel", w.Worn(Two, "hair"));
        w.Do(new CreateCharacterCommand(One, Hero.Tammo, values));
        Check.That(w.Refused(Gde.Wardrobe.Texts.Created), "twice");
        w.Do(new CreateCharacterCommand(Two, Hero.Anita, values, null, new Dictionary<string, string> { ["top"] = "koksjas.wit" }));
        Check.That(w.Refused(Gde.Wardrobe.Texts.Unknown), "no free clothes");
        var look = Catalog.Appearance.StartOutfits["anita"][0];
        w.Do(new CreateCharacterCommand(Two, Hero.Anita, values, null, look.Worn));
        w.Do(new ChooseHeroCommand(Two, Hero.Anita));
        Check.That(ClothingRules.IsDressed(Catalog, w.Wardrobe.EffectiveWorn(Two)), "dressed");
    }

    [Test]
    public static void PresetsSaveWearCycleAndShare()
    {
        var w = new World(One);
        w.Do(new CyclePresetCommand(One, 1));
        Check.That(w.Refused(Gde.Wardrobe.Texts.NoPreset), "none");
        w.Do(new SavePresetCommand(One, 0, " <Gewoon> "));
        Check.Equal("Gewoon", w.Wardrobe.Presets(One)[0]!.Name);
        w.Do(new TakeOffCommand(One, "hat"));
        w.Do(new SavePresetCommand(One, 1));
        w.Do(new WearPresetCommand(One, 0));
        Check.Equal("stadjerspet.roest", w.Worn(One, "hat"));
        w.Do(new CyclePresetCommand(One, 1));
        Check.Equal("", w.Worn(One, "hat"));
        w.Do(new SavePresetCommand(One, 0, "Kaal"));
        w.Do(new RestorePresetCommand(One));
        Check.Equal("Gewoon", w.Wardrobe.Presets(One)[0]!.Name);

        var shared = Codes.EncodeOutfit(Catalog, new Dictionary<string, string> { ["top"] = "colbert.zwart", ["shoes"] = "gympen.wit" });
        w.Do(new ImportPresetCommand(One, 2, shared));
        w.Do(new WearPresetCommand(One, 2));
        Check.That(w.Events.OfType<PresetWorn>().Single().Missing.Count > 0, "missing pieces reported");
        Check.That(ClothingRules.HasTorso(w.Wardrobe.EffectiveWorn(One)), "still dressed");
    }

    [Test]
    public static void WorkKitAndStoryLookLieOverTheOwnClothes()
    {
        var w = new World(One, Two);
        var own = w.Wardrobe.OutfitCode(One);
        w.Happen(new JobStarted(7, One, "taxi"));
        Check.Equal("pantalon.zwart", w.Worn(One, "bottom"));
        w.Happen(new JobJoined(Two, 7));
        Check.Equal("pantalon.zwart", w.Worn(Two, "bottom"));
        w.Happen(new JobEnded(7, [One, Two], Gde.Economy.Texts.ShiftStopped));
        Check.Equal(own, w.Wardrobe.OutfitCode(One));

        w.Happen(new StoryLookForced(One, "corps"));
        Check.Equal("jack.marine", w.Worn(One, "outer"));
        Check.Equal(own, w.Wardrobe.OutfitCode(One), "a costume stays on the own screen");
        w.Happen(new StoryLookForced(One, "incognito"));
        Check.That(w.Wardrobe.OutfitCode(One) != own, "a disguise is seen");
        w.Happen(new StoryLookForced(One, null));
        Check.Equal(own, w.Wardrobe.OutfitCode(One));
        Check.That(Codes.IsStartOutfit(Catalog, own), "start clothes");
    }

    [Test]
    public static void SaveAndLoadKeepEveryPlayersWardrobe()
    {
        var w = new World(One, Two);
        w.Give(One, 900);
        w.Do(new CreateCharacterCommand(One, Hero.Tammo, new Dictionary<string, string> { ["huid"] = "olijf", ["lengte"] = "2" }, new Dictionary<string, string> { ["outer"] = "groen" }));
        w.Do(new BuyClothesCommand(One, Shop, [w.ForSale(One, "top")]));
        w.Do(new SavePresetCommand(One, 3, "Mooi"));
        w.Do(new CutHairCommand(One, "afro", "blond"));
        w.Do(new ChooseHeroCommand(Two, Hero.Anita));
        w.Sim.Leave(One);
        w.Step();
        var next = w.Reload();
        Check.Equal(w.Wardrobe.OutfitCode(One), next.Wardrobe.OutfitCode(One));
        Check.Equal(w.Wardrobe.AppearanceCode(One), next.Wardrobe.AppearanceCode(One));
        Check.Equal(w.Wardrobe.Owned(One).Count, next.Wardrobe.Owned(One).Count);
        Check.Equal("Mooi", next.Wardrobe.Presets(One)[3]!.Name);
        Check.Equal(Hero.Anita, next.Wardrobe.HeroOf(Two));
        Check.Equal(1, next.Wardrobe.Bought(One));
        Check.That(next.Wardrobe.OwnedHairStyles(One).Contains("afro"), "haircut kept");
    }

    [Test]
    public static void JavaScriptSaveIsTakenOver()
    {
        var w = new World(One);
        var clothing = JsonNode.Parse("""{"v":1,"bought":3,"tammo":{"o":["colbert.marine","bestaatniet.x"],"w":{"top":"overhemd.wit","bottom":"chino.zand","shoes":"gympen.ecru"},"h":"afro.ros","b":"lang","p":[null,{"n":"Werk","w":{"top":"tshirt.wit"}}]}}""");
        var appearance = JsonNode.Parse("""{"v":1,"tammo":{"u":{"v":1,"lengte":-2,"huid":"koffie"},"hs":["mohawk"],"hk":["paars"]}}""");
        w.Wardrobe.ImportJavaScript(One, clothing, appearance, ["anita:pastel"]);
        Check.Equal("overhemd.wit", w.Worn(One, "top"));
        Check.Equal("afro.ros", w.Worn(One, "hair"));
        Check.Equal("Werk", w.Wardrobe.Presets(One)[1]!.Name);
        Check.Equal("-2", w.Wardrobe.AppearanceOf(One)["lengte"]);
        Check.That(w.Wardrobe.OwnedHairStyles(One).Contains("mohawk"), "hair");
        w.Do(new ChooseHeroCommand(One, Hero.Anita));
        Check.That(w.Wardrobe.Owned(One).Contains("korte_jas.roze"), "old set");
    }

    [Test]
    public static void IdleTickDoesNotAllocate()
    {
        var w = new World(One, Two);
        w.Give(One, 500);
        w.Do(new BuyClothesCommand(One, Shop, [w.ForSale(One, "top")]));
        var context = new SimContext(w.Sim);
        Check.Equal(0L, Check.Allocated(() => w.Wardrobe.Tick(context)));
    }

    [Test]
    public static void EveryTextKeyHasDutchText()
    {
        var texts = JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(Path.Combine(Root(), "text", "wardrobe.nl.json")))!;
        var c = Catalog;
        var keys = new List<TextKey>();
        keys.AddRange(typeof(Gde.Wardrobe.Texts).GetFields().Select(f => (TextKey)f.GetValue(null)!));
        keys.AddRange(c.Data.Items.SelectMany(i => new[] { i.Name, i.Description }));
        keys.AddRange(c.Data.Sets.SelectMany(s => new[] { s.Name, s.Description }));
        keys.AddRange(c.Data.Palette.Select(x => x.Name));
        keys.AddRange(c.Appearance.HairColors.Select(x => x.Name));
        keys.AddRange(c.Appearance.Bodies.Select(x => x.Name));
        keys.AddRange(c.Appearance.HairGroups.Select(x => x.Name));
        keys.AddRange(c.Appearance.Fields.SelectMany(f => f.Options.Select(o => new TextKey($"wardrobe.appearance.{f.Id}.{o.Id}")).Append(new($"wardrobe.appearance.field.{f.Id}"))));
        keys.AddRange(c.Appearance.HairStyles.Select(s => new TextKey($"wardrobe.hair.style.{s}")));
        keys.AddRange(c.Data.Neighbourhoods.Values.Select(p => new TextKey($"wardrobe.compliment.{p}")));
        keys.AddRange(c.Data.Workwear.Keys.Select(t => new TextKey($"wardrobe.workwear.{t}")));
        foreach (var who in (string[])["tammo", "tessa"])
            keys.AddRange(((string[])["0", "1", "2", "3", "bald", "mohawk", "playful"]).Select(n => new TextKey($"wardrobe.hair.reaction.{who}.{n}")));
        foreach (var kind in (string[])["knippen", "tondeuse", "kleur"])
            keys.AddRange(((int[])[0, 1]).Select(n => new TextKey($"wardrobe.hair.cut.{kind}.{n}")));
        var missing = keys.Where(k => !texts.TryGetValue(k.Id, out var v) || v.Length == 0).Select(k => k.Id).Distinct().ToList();
        Check.That(missing.Count == 0, "missing: " + string.Join(", ", missing.Take(10)));
    }
}
