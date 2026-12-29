using Gde.Core;
using Gde.Economy;
using Gde.Vehicles;

namespace Gde.Game.Ui.Shops;

/// <summary>
/// Turns the economy state of one player into a screen (game/js/shops.js is the specification). It only reads:
/// every choice is a command. Vehicles is optional; with it dealers show driving figures and the paint shop
/// checks that the player sits in a vehicle.
/// </summary>
public sealed partial class ShopBook(Simulation simulation, EconomyModule economy, VehicleSystem? vehicles = null,
    Func<PlayerId, Vehicle, WorldPos, bool>? canPawn = null)
{
    /// <summary>For the screen that draws the preview.</summary>
    public VehicleSystem? Vehicles => vehicles;

    /// <summary>The hour of the day, for what the person behind the counter suggests (gerechten.js).</summary>
    public Func<double>? Hour { get; init; }

    private static string? Advice(string shop, double hour) => shop switch
    {
        "super" => hour switch { >= 5 and < 11 => "krentenbol", >= 11 and < 17 => "koffie", >= 17 and < 23 => "drop", _ => "energie" },
        "snack" => hour switch { >= 11 and < 15 => "kroket", >= 15 and < 20 => "frikandel", >= 20 or < 3 => "kapsalon", _ => "oorlog" },
        _ => null,
    };

    private static readonly string[] Workshops = ["tuning", "fietsenmaker", "boot"];
    private static readonly string[] Dealers = ["auto", "fietsen", "boot", "heli"];

    private EconomyCatalog Catalog => economy.Catalog;

    public Screen Shop(PlayerId player, string shop)
    {
        var def = Catalog.Shops[shop];
        var money = economy.Wallet.Balance(player);
        var sections = new List<Section>();
        Line? note = null;

        // the man at Box 13 wants no police at his door
        if (shop == "garagebox" && economy.Wallet.Stars(player) > 0) note = Line.Of("shops.note.boxShut");
        else
        {
            if (shop == "pand")
            {
                Pawn(player, sections);
                Stolen(player, sections);
            }
            else Counter(player, shop, money, sections);
            if (Dealers.Contains(shop)) Dealer(player, shop, money, sections);
            if (Workshops.Contains(shop)) Workshop(player, shop, money, sections);
            if (shop == "spuit") Paint(player, money, sections);
            if (sections.Count == 0) note = Line.Of(shop == "pand" ? "shops.note.nothingToSell" : "shops.note.nothingHere");
        }
        note = MarkStory(player, shop, sections) ?? note;
        if (note is null && Hour is { } now && Advice(shop, now()) is { } advice) note = Line.Of("shops.advice." + advice);
        return new Screen(new Line(def.Name), new Line(def.Tagline), money, sections, note);
    }

    public Screen Garage(PlayerId player)
    {
        var money = economy.Wallet.Balance(player);
        var entries = new List<Entry>();
        foreach (var def in Catalog.Vehicles.Values)
        {
            if (economy.Garage.Find(player, def.Id) is not { } owned) continue;
            var actions = new List<EntryAction> { Deliver(player, def, owned, money) };
            var cost = economy.Garage.RepairCost(player, def.Id);
            if (cost > 0) actions.Add(Repair(player, def.Id, cost, money));
            var sellable = def is { Price: > 0, Unlock: null };
            var value = sellable ? EconomyMath.SellValue(Catalog.Rules.Garage, def.Price, owned.Health, owned.Lost) : 0;
            actions.Add(new EntryAction("sell", sellable ? Line.Of("shops.action.sell", Money.Euro(value)) : Line.Of("shops.action.sellNot"),
                new SellVehicleCommand(player, def.Id), Income: value, Why: sellable ? null : Line.Of("shops.why.noSale"), AlwaysConfirm: true, Danger: true));

            var installed = Catalog.Upgrades.Where(u => u.Class == def.Upgrades && owned.Upgrades.Contains(u.Id)).ToList();
            var stats = Stats(def, installed);
            stats.Add(new StatBar(Line.Of("shops.stat.condition"), owned.Health / 100.0)); // the bar says it: never a percentage
            var chip = Line.Of(owned.Lost ? "shops.chip.lost" : owned.Parked is null ? "shops.chip.home" : "shops.chip.outside");
            var effect = installed.Count == 0 ? null
                : Line.Of("shops.effect.installed", installed.Select(u => new Line(u.Name)).Aggregate((a, b) => Line.Of("shops.value.list", a, b)));
            entries.Add(new Entry(def.Id, new Line(def.Name), new Line(def.Desc), EntryStatus.Available, chip, actions, stats, effect,
                Preview(def.Id, owned.Upgrades), "vehicle:" + def.Id));
        }
        var sections = entries.Count > 0 ? new List<Section> { new(Line.Of("shops.section.mine"), entries) } : [];
        // the collection: what this player has seen from the inside but does not own, and how far it is
        var seen = Catalog.Vehicles.Values.Where(d => economy.Garage.IsKnown(player, d.Id) && economy.Garage.Find(player, d.Id) is null)
            .Select(d => new Entry("known:" + d.Id, new Line(d.Name), new Line(d.Desc), EntryStatus.Owned, Line.Of("shops.chip.known"), [], [],
                Picture: "vehicle:" + d.Id)).ToList();
        if (seen.Count > 0) sections.Add(new(Line.Of("shops.section.known"), seen));
        var (known, total) = economy.Garage.Discovered(player);
        return new Screen(Line.Of("shops.garage.title"), Line.Of("shops.garage.known", known, total), money, sections,
            entries.Count > 0 ? null : Line.Of("shops.note.emptyGarage"));
    }

    // the picture of an item: its own model, or the one it looks like; a sign when the design has none
    private static string ItemPicture(ItemDef i) => i.Id switch
    {
        "pistol" => "item:w_pistol",
        "shotgun" => "item:w_shotgun",
        "jachtgeweer" => "item:w_jachtgeweer",
        // no picture of their own: shown as the model one holds, never as another weapon
        "uzi" or "revolver" or "karabijn" or "mitrailleur" or "dubbelloops" or "frituurschep" => "weapon:" + i.Id,
        "waterpistool" or "carbidbus" or "vuurwerk" or "knuppel" or "hockeystick" or "bezem" or "fietspomp" or "klomp" or "polsstok" => "item:w_" + i.Id,
        "krentenbol" or "koffie" or "drop" or "energie" or "ehbo" or "kroket" or "frikandel" or "eierbal" or "kapsalon" => "item:" + i.Id,
        "oorlog" => "item:patat",
        "tabak_eierbal" or "eikea_eierbal" => "item:eierbal",
        "tabak_koek" => "item:koek",
        "tabak_drop" => "item:drop",
        "tabak_kauwgom" => "item:kauwgom",
        "eikea_hotdog" => "item:hotdog",
        "bodywarmer" or "vest" or "tweedehandsvest" => "item:vest",
        "eikea_tas" => "shopping-bag",
        _ => i.Kind == "food" ? "fork-knife" : "package",
    };

    private static string UpgradePicture(string upgrade) => upgrade switch
    {
        "motor" or "versnelling" => "item:chip",
        "turbo" => "item:turbo",
        "remmen" or "schijven" => "item:schijf",
        "grip" or "banden" or "plakbanden" => "item:band",
        _ => "wrench",
    };

    // --- weapons, food, armour -------------------------------------------------------------

    private void Counter(PlayerId player, string shop, long money, List<Section> sections)
    {
        var items = Catalog.Items.Values.Where(i => i.Shops.Contains(shop)).ToList();
        Add(sections, "shops.section.weapons", items.Where(i => i.Kind == "weapon" && !i.Melee).Select(i => Weapon(player, shop, i, money)));
        Add(sections, "shops.section.melee", items.Where(i => i.Kind == "weapon" && i.Melee).Select(i => Weapon(player, shop, i, money)));
        Add(sections, "shops.section.armor", items.Where(i => i.Kind == "armor").Select(i => Armor(player, shop, i, money)));
        var food = items.Where(i => i.Kind == "food").ToList();
        Add(sections, "shops.section.food", food.Select(i => Food(player, shop, i, money)));
        if (food.Count > 0)
            Add(sections, "shops.section.carried", Catalog.Items.Values.Where(i => i.Kind == "food" && economy.Shop.Food(player, i.Id) > 0).Select(i => Carried(player, i)));
    }

    private Entry Weapon(PlayerId player, string shop, ItemDef w, long money)
    {
        var owned = economy.Shop.HasWeapon(player, w.Id);
        var rounds = economy.Shop.Ammo(player, w.Id);
        var buy = new BuyCommand(player, shop, w.Id);
        var chip = owned ? Line.Of("shops.chip.owned") : null;
        if (w.Melee || !owned)
        {
            var effect = w.Melee ? null : Line.Of("shops.effect.withAmmo", Math.Min(w.Cap, w.Ammo));
            var action = Buy("buy", buy, w.Price, money, owned ? Line.Of("shops.why.owned") : null);
            return new Entry(w.Id, new Line(w.Name), new Line(w.Desc), owned ? EntryStatus.Owned : Status(w.Price, money), chip, [action], [], effect,
                Picture: ItemPicture(w));
        }
        var gain = Math.Max(0, Math.Min(w.Ammo, w.Cap - rounds));
        var price = EconomyMath.AmmoPrice(w.AmmoPrice, w.Ammo, gain);
        var refill = Buy("buy", buy, price, money, gain == 0 ? Line.Of("shops.why.full") : null);
        return new Entry(w.Id, Line.Of("shops.item.ammo", new Line(w.Name)), Line.Of("shops.effect.have", rounds),
            gain == 0 ? EntryStatus.Unavailable : Status(price, money), chip, [refill], [],
            gain == 0 ? null : Line.Of("shops.effect.ammo", rounds, rounds + gain), Picture: ItemPicture(w), Count: rounds);
    }

    private Entry Armor(PlayerId player, string shop, ItemDef i, long money) =>
        new(i.Id, new Line(i.Name), new Line(i.Desc), Status(i.Price, money), null,
            [Buy("buy", new BuyCommand(player, shop, i.Id), i.Price, money)], [], Line.Of("shops.effect.armor", i.Armor), Picture: ItemPicture(i));

    private Entry Food(PlayerId player, string shop, ItemDef i, long money)
    {
        var full = economy.Shop.Food(player, i.Id) >= Catalog.Rules.FoodStashMax;
        var eat = new EntryAction("eat", Line.Of("shops.action.eatNow", Money.Euro(i.Price)), new BuyCommand(player, shop, i.Id), i.Price,
            Why: Broke(i.Price, money));
        var take = new EntryAction("take", Line.Of("shops.action.takeAway", Money.Euro(i.Price)), new BuyCommand(player, shop, i.Id, TakeAway: true), i.Price,
            Why: full ? Line.Of("shops.why.full") : Broke(i.Price, money));
        return new Entry(i.Id, new Line(i.Name), new Line(i.Desc), Status(i.Price, money), null, [eat, take], [], Line.Of("shops.effect.health", i.Health),
            Picture: ItemPicture(i), Count: economy.Shop.Food(player, i.Id));
    }

    private Entry Carried(PlayerId player, ItemDef i) =>
        new("carried:" + i.Id, Line.Of("shops.item.carried", new Line(i.Name), economy.Shop.Food(player, i.Id)), new Line(i.Desc), EntryStatus.Available, null,
            [new EntryAction("use", Line.Of("shops.action.eat"), new EatCommand(player, i.Id))], [], Line.Of("shops.effect.health", i.Health),
            Picture: ItemPicture(i), Count: economy.Shop.Food(player, i.Id));

    // --- pawn shop: the simulation buys weapons; stolen vehicles arrive there as an event ----

    private void Pawn(PlayerId player, List<Section> sections) =>
        Add(sections, "shops.section.sell", Catalog.Items.Values.Where(i => i.Kind == "weapon" && economy.Shop.HasWeapon(player, i.Id)).Select(w =>
        {
            var rounds = economy.Shop.Ammo(player, w.Id);
            var income = EconomyMath.GunResale(w, rounds);
            var sell = new EntryAction("sell", Line.Of("shops.action.sell", Money.Euro(income)), new SellWeaponCommand(player, w.Id),
                Income: income, AlwaysConfirm: !w.Melee && rounds >= 100, Danger: true);
            return new Entry(w.Id, new Line(w.Name), w.Melee ? Line.Of("shops.pawn.melee") : Line.Of("shops.effect.have", rounds),
                EntryStatus.Available, null, [sell], [], Picture: ItemPicture(w), Count: rounds);
        }));

    private void Stolen(PlayerId player, List<Section> sections)
    {
        if (vehicles is null || canPawn is null || simulation.Find(player) is not { } who) return;
        Add(sections, "shops.section.stolen", vehicles.Vehicles.Where(v => canPawn(player, v, who.Position)).Select(v =>
        {
            var income = Catalog.Rules.Pawn.Resale.GetValueOrDefault(GameSession.OwnedVehicleSystem.ResaleClass(v.Spec));
            var sell = new EntryAction("sell", income > 0 ? Line.Of("shops.action.sell", Money.Euro(income)) : Line.Of("shops.action.sellNot"),
                new SellStolenVehicleCommand(player, v.Id.Value), Income: income, Why: income > 0 ? null : Line.Of("shops.why.noSale"),
                AlwaysConfirm: true, Danger: true);
            return new Entry("stolen:" + v.Id.Value, new Line(v.Spec.Name.Id), Line.Of("shops.pawn.stolen"), EntryStatus.Available, null, [sell], [],
                Picture: "vehicle:" + v.Spec.Id);
        }));
    }

    // --- dealers ------------------------------------------------------------------------------

    private void Dealer(PlayerId player, string shop, long money, List<Section> sections)
    {
        // what is locked stands at the back
        var stock = Catalog.Vehicles.Values.Where(v => v.Shop == shop)
            .OrderBy(v => v.Unlock is { } u && !economy.Garage.Unlocked(player, u)).ThenBy(v => v.Price).ToList();
        Add(sections, "shops.section.forSale", stock.Select(v =>
        {
            var owned = economy.Garage.Find(player, v.Id) is not null;
            var locked = v.Unlock is { } unlock && !economy.Garage.Unlocked(player, unlock);
            var why = owned ? Line.Of("shops.why.owned") : locked ? Line.Of("shops.why.locked") : null;
            var buy = Buy("buy", new BuyCommand(player, shop, v.Id), v.Price, money, why);
            var status = owned ? EntryStatus.Owned : locked ? EntryStatus.Locked : Status(v.Price, money);
            var chip = owned ? Line.Of("shops.chip.owned") : locked ? Line.Of("shops.chip.locked") : null;
            return new Entry(v.Id, new Line(v.Name), new Line(v.Desc), status, chip, [buy], Stats(v, []), Preview: Preview(v.Id, []),
                Picture: "vehicle:" + v.Id);
        }));
        Add(sections, "shops.section.mine", stock.Where(v => economy.Garage.Find(player, v.Id) is not null).Select(v =>
        {
            var owned = economy.Garage.Find(player, v.Id)!;
            return new Entry("mine:" + v.Id, new Line(v.Name), Line.Of("shops.dealer.deliver"), EntryStatus.Available,
                Line.Of(owned.Lost ? "shops.chip.lost" : "shops.chip.owned"), [Deliver(player, v, owned, money)], Stats(v, []),
                Preview: Preview(v.Id, owned.Upgrades), Picture: "vehicle:" + v.Id);
        }));
    }

    private EntryAction Deliver(PlayerId player, VehicleDef def, OwnedVehicle owned, long money)
    {
        var fee = simulation.Find(player) is { } p ? economy.Garage.DeliveryFee(p, def.Id) : 0;
        var key = owned.Lost ? "shops.action.replace" : "shops.action.deliver";
        return new EntryAction("deliver", fee > 0 ? Line.Of(key, Money.Euro(fee)) : Line.Of("shops.action.deliverFree"),
            new DeliverVehicleCommand(player, def.Id), fee, Why: Broke(fee, money));
    }

    private static EntryAction Repair(PlayerId player, string vehicle, long cost, long money) =>
        new("repair", Line.Of("shops.action.repair", Money.Euro(cost)), new RepairVehicleCommand(player, vehicle), cost, Why: Broke(cost, money));

    // --- workshops ------------------------------------------------------------------------------

    private static bool ServedBy(string shop, string kind) => shop switch
    {
        "tuning" => kind == "car",
        "fietsenmaker" => kind is "bike" or "scooter",
        "boot" => kind == "boat",
        _ => false,
    };

    private void Workshop(PlayerId player, string shop, long money, List<Section> sections)
    {
        var any = false;
        foreach (var def in Catalog.Vehicles.Values)
        {
            if (!ServedBy(shop, def.Kind) || economy.Garage.Find(player, def.Id) is not { Lost: false } owned) continue;
            any = true;
            var installed = Catalog.Upgrades.Where(u => u.Class == def.Upgrades && owned.Upgrades.Contains(u.Id)).ToList();
            var entries = Catalog.Upgrades.Where(u => u.Class == def.Upgrades).Select(u =>
            {
                var has = owned.Upgrades.Contains(u.Id);
                var action = Buy("buy", new UpgradeVehicleCommand(player, def.Id, u.Id), u.Price, money, has ? Line.Of("shops.why.installed") : null);
                return new Entry(def.Id + ":" + u.Id, new Line(u.Name), new Line(u.Desc), has ? EntryStatus.Owned : Status(u.Price, money),
                    has ? Line.Of("shops.chip.installed") : null, [action], Stats(def, installed, has ? null : u), Preview: Preview(def.Id, owned.Upgrades.Append(u.Id)),
                    Picture: UpgradePicture(u.Id));
            }).ToList();
            var cost = economy.Garage.RepairCost(player, def.Id);
            var repair = cost > 0 ? Repair(player, def.Id, cost, money)
                : new EntryAction("repair", Line.Of("shops.action.repairNone"), new RepairVehicleCommand(player, def.Id), Why: Line.Of("shops.why.whole"));
            entries.Add(new Entry(def.Id + ":repair", Line.Of("shops.item.repair"), Line.Of("shops.repair.desc"),
                cost > 0 ? Status(cost, money) : EntryStatus.Unavailable, null, [repair],
                [new StatBar(Line.Of("shops.stat.condition"), owned.Health / 100.0, cost > 0 ? 1 : null)],
                Preview: Preview(def.Id, owned.Upgrades), Picture: "wrench"));
            sections.Add(new Section(Line.Of("shops.section.onYour", new Line(def.Name)), entries));
        }
        if (!any) sections.Add(new Section(Line.Of("shops.section.workshop"), [], Line.Of("shops.note.nothingToTune")));
        UndoWork(player, sections);
    }

    // --- paint shop ------------------------------------------------------------------------------

    private void Paint(PlayerId player, long money, List<Section> sections)
    {
        var stars = economy.Wallet.Stars(player);
        var price = EconomyMath.PaintCost(Catalog.Rules.Fines, stars);
        var car = vehicles?.VehicleOf(player);
        var entries = TrafficLooks.ShopPaints.Select(p =>
        {
            var refused = economy.Garage.PaintRefused?.Invoke(player, p.Id) is { } why ? new Line(why.Id) : null;
            var blocked = car is null ? Line.Of("shops.why.noVehicle")
                : car.Paint == TrafficLooks.ShopPaint(p.Id) ? Line.Of("shops.why.sameColour") : refused;
            var action = Buy("buy", new ResprayCommand(player, p.Id), price, money, blocked);
            return new Entry("respray:" + p.Id, Line.Of("shops.paint." + p.Id), Line.Of("shops.respray.desc"),
                blocked is null ? Status(price, money) : EntryStatus.Unavailable, null, [action], [],
                stars > 0 ? Line.Of("shops.respray.wanted") : null, Picture: $"paint:{TrafficLooks.Colour(TrafficLooks.ShopPaint(p.Id)):x6}");
        }).ToList();
        Add(sections, "shops.section.paint", entries);
        UndoWork(player, sections);
    }

    private void UndoWork(PlayerId player, List<Section> sections)
    {
        if (!economy.Garage.CanUndo(player, simulation.TickCount)) return;
        var undo = new EntryAction("undo", Line.Of("shops.action.undo"), new UndoWorkCommand(player));
        sections.Add(new Section(Line.Of("shops.section.undo"), [new Entry("undo", Line.Of("shops.item.undo"), Line.Of("shops.undo.desc"), EntryStatus.Available, null, [undo], [], Picture: "wrench")]));
    }

    private VehiclePreview? Preview(string vehicle, IEnumerable<string> upgrades)
    {
        var parts = TuningParts.None;
        foreach (var upgrade in upgrades)
            parts |= upgrade switch
            {
                "motor" or "versnelling" => TuningParts.Engine,
                "turbo" or "uitlaat" => TuningParts.Exhaust,
                "grip" or "banden" or "plakbanden" => TuningParts.Grip,
                "remmen" or "schijven" => TuningParts.Brakes,
                "sperdiff" => TuningParts.Diff,
                _ => TuningParts.None,
            };
        return vehicles is not null && vehicles.Catalog.All.Any(s => s.Id == vehicle) ? new VehiclePreview(vehicle, parts) : null;
    }

    // --- shared --------------------------------------------------------------------------------

    private static void Add(List<Section> sections, string title, IEnumerable<Entry> entries)
    {
        var list = entries.ToList();
        if (list.Count > 0) sections.Add(new Section(Line.Of(title), list));
    }

    private static EntryStatus Status(long price, long money) => price > money ? EntryStatus.TooExpensive : EntryStatus.Available;

    private static Line? Broke(long price, long money) => price > money ? Line.Of("shops.why.broke", Money.Euro(price - money)) : null;

    private static EntryAction Buy(string id, ICommand command, long price, long money, Line? why = null) =>
        new(id, price > 0 ? Line.Of("shops.action.buy", Money.Euro(price)) : Line.Of("shops.action.free"), command, price, Why: why ?? Broke(price, money));

    private List<StatBar> Stats(VehicleDef def, IReadOnlyList<UpgradeDef> installed, UpgradeDef? next = null)
    {
        var bars = new List<StatBar>();
        if (vehicles is null || vehicles.Catalog.All.FirstOrDefault(s => s.Id == def.Id) is not { } spec) return bars;
        var family = vehicles.Catalog.All.Where(s => s.Family == spec.Family).ToList();
        Bar("shops.stat.speed", "maxSpeed", s => s.TopSpeed, true);
        Bar("shops.stat.accel", "accel", s => s.Accel, false);
        Bar("shops.stat.brake", "brake", s => s.Brake, false);
        Bar("shops.stat.turn", "turnRate", s => s.TurnRate, false);
        if (def.Kind == "car") RollingRoad();
        return bars;

        void RollingRoad()
        {
            var now = Read(installed);
            var after = next is null ? (Gde.Racing.DynoReading?)null : Read([.. installed, next]);
            if (now.Seconds100 is { } seconds)
                bars.Add(new StatBar(Line.Of("shops.stat.sprint"), Math.Min(1, 4 / seconds), after?.Seconds100 is { } s ? Math.Min(1, 4 / s) : null,
                    after?.Seconds100 is { } b && b != seconds ? Line.Of("shops.value.secondsTo", seconds, b) : Line.Of("shops.value.seconds", seconds)));
            bars.Add(new StatBar(Line.Of("shops.stat.stopping"), Math.Min(1, 20.0 / Math.Max(1, now.BrakeMetres)),
                after is { } a ? Math.Min(1, 20.0 / Math.Max(1, a.BrakeMetres)) : null,
                after is { } c && c.BrakeMetres != now.BrakeMetres ? Line.Of("shops.value.metresTo", now.BrakeMetres, c.BrakeMetres)
                    : Line.Of("shops.value.metres", now.BrakeMetres)));
        }

        Gde.Racing.DynoReading Read(IReadOnlyList<UpgradeDef> parts)
        {
            double Factor(string mult) => parts.Aggregate(1.0, (v, u) => v * u.Mult.GetValueOrDefault(mult, 1));
            return Gde.Racing.Dyno.Measure(spec, Factor("maxSpeed"), Factor("accel"), Factor("brake"));
        }

        void Bar(string label, string mult, Func<VehicleSpec, double> get, bool kmh)
        {
            var max = family.Max(get);
            if (max <= 0) return;
            var now = installed.Aggregate(get(spec), (v, u) => v * u.Mult.GetValueOrDefault(mult, 1));
            var after = next is not null && next.Mult.TryGetValue(mult, out var m) ? now * m : (double?)null;
            Line? value = !kmh ? null : after is { } a ? Line.Of("shops.value.kmhTo", (int)Math.Round(now * 3.6), (int)Math.Round(a * 3.6))
                : Line.Of("shops.value.kmh", (int)Math.Round(now * 3.6));
            bars.Add(new StatBar(Line.Of(label), Math.Min(1, now / max), after is { } x ? Math.Min(1, x / max) : null, value));
        }
    }
}
