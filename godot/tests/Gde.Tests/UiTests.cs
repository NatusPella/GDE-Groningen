using System.Text.Json.Nodes;
using Gde.World;
using System.Text.Json;
using Gde.Core;
using Gde.Economy;
using Gde.Settings;
using Gde.Ui;
using Gde.Police;
using Gde.Saving;
using Gde.Story;
using Gde.Wardrobe;

namespace Gde.Tests;

public static class UiTests
{
    private static readonly PlayerId Me = new(1), Other = new(2);

    private static HudModel Model(out HudInput input, HudMode mode = HudMode.Slim)
    {
        var model = new HudModel(Me) { Mode = mode };
        input = new HudInput { Money = 100, ClockMinutes = 600, Help = new TextKey("ui.help_foot") };
        model.Update(input, 0.1);
        return model;
    }

    [Test]
    public static void MoneyShowsOnChangeAndLeaves()
    {
        var model = Model(out var input);
        Check.That(!model.Visible.Money, "money without a change");
        input.Money = 90;
        model.Update(input, 1);
        Check.That(model.Visible.Money, "no money after a change");
        for (var i = 0; i < 5; i++) model.Update(input, 1);
        Check.That(!model.Visible.Money, "money stays");
        model.Peek();
        model.Update(input, 0.1);
        Check.That(model.Visible.Money && model.Visible.Clock, "no peek");
    }

    [Test]
    public static void ModesAndLowHealth()
    {
        var all = Model(out _, HudMode.All);
        Check.That(all.Visible.Money && all.Visible.Clock && all.Visible.Help, "all shows everything");
        var minimal = Model(out var input, HudMode.Minimal);
        input.Stars = 2;
        input.Health = 100;
        minimal.Update(input, 0.1);
        Check.That(minimal.Visible.Stars && !minimal.Visible.Money && !minimal.Visible.Help && !minimal.Visible.Health, "minimal");
        input.Health = 20;
        minimal.Update(input, 0.1);
        Check.That(minimal.Visible.Health, "low health hidden");
    }

    [Test]
    public static void EventsReachOnlyTheirPlayer()
    {
        var model = Model(out _);
        model.On(
        [
            new PoliceNotice(Other, PoliceText.Escaped),
            new MissionInvited(Other, 3, "M02", Me, false),
            new PoliceNotice(Me, PoliceText.BoxedIn),
        ], _ => 10);
        Check.Equal(PoliceText.BoxedIn, model.Notices.Current!.Value.Text);
        Check.Equal(0, model.Notices.Waiting);
        Check.That(model.Invite is null, "invite of another player");
    }

    [Test]
    public static void InviteIsAnsweredOnceAndLapses()
    {
        var model = Model(out var input);
        model.On([new MissionInvited(Me, 3, "M02", Other, false)], _ => 0);
        Check.Equal<ICommand?>(new JoinMission(Me, 3, true), model.Answer(true));
        Check.That(model.Answer(true) is null, "answered twice");
        model.On([new JobInvited(Me, 7, Other, "bezorger")], _ => 0);
        model.Update(input, HudModel.InviteSeconds + 1);
        Check.That(model.Invite is null, "invite did not lapse");
    }

    [Test]
    public static void NoticesQueueAndHold()
    {
        Check.Equal(4.0, NoticeQueue.SecondsFor(10));
        Check.Equal(6.0, NoticeQueue.SecondsFor(45));
        Check.Equal(10.0, NoticeQueue.SecondsFor(500));
        var queue = new NoticeQueue();
        queue.Add(new(new("a")), 10);
        queue.Add(new(new("b")), 10);
        queue.Tick(100, held: true);
        Check.Equal("a", queue.Current!.Value.Text.Id);
        queue.Tick(5);
        Check.Equal("b", queue.Current!.Value.Text.Id);
        queue.Tick(5);
        Check.That(queue.Current is null, "queue not empty");
        for (var i = 0; i < 20; i++) queue.Add(new(new("x")), 1);
        Check.Equal(NoticeQueue.Capacity, queue.Waiting);
    }

    [Test]
    public static void HudUpdateDoesNotAllocate()
    {
        var model = Model(out var input);
        Check.Equal(0L, Check.Allocated(() => model.Update(input, 0.01)));
    }

    [Test]
    public static void KeyHintIsSaidOnce()
    {
        var model = Model(out var input);
        Check.That(model.Visible.Help, "no hint the first time");
        input.Help = new TextKey("ui.help_drive");
        model.Update(input, HudModel.HelpShow + 1);
        model.Update(input, 0.1);
        Check.That(!model.Visible.Help, "hint stays");
        input.Help = new TextKey("ui.help_foot");
        model.Update(input, 0.1);
        Check.That(!model.Visible.Help, "hint repeats");
    }

    [Test]
    public static void MoneyChangeIsNamedForAMoment()
    {
        var model = Model(out var input);
        Check.Equal(0L, model.MoneyDelta);
        input.Money = 60;
        model.Update(input, 0.1);
        Check.Equal(-40L, model.MoneyDelta);
        for (var i = 0; i < 6; i++) model.Update(input, 1);
        Check.Equal(0L, model.MoneyDelta);
    }

    [Test]
    public static void HealthShowsOnlyWhenNotWhole()
    {
        var model = new HudModel(default);
        model.Update(new HudInput { Health = 100 }, 0.1);
        Check.That(!model.Visible.Health, "whole health shown");
        model.Update(new HudInput { Health = 80 }, 0.1);
        model.Update(new HudInput { Health = 80 }, 60);
        Check.That(model.Visible.Health, "damage forgotten");
        model.Update(new HudInput { Health = 100, Weapon = "x" }, 0.1);
        Check.That(model.Visible.Health, "no health with a weapon");
    }

    [Test]
    public static void GearFollowsSpeed()
    {
        Check.Equal(1, HudText.Engine(0, 40).Gear);
        Check.Equal(5, HudText.Engine(40, 40).Gear);
        Check.Equal(0, HudText.Engine(-3, 40).Gear);
        Check.That(HudText.Engine(40, 40).Revs is > 0 and <= 1, "revs outside the arc");
    }

    [Test]
    public static void DrivingExplanationGoesOnFoot()
    {
        var seen = "";
        var lessons = new Lessons(() => seen, s => seen = s);
        lessons.Update(Lessons.Pause, new LessonMoment(true, false, false, false, false, false), false);
        Check.Equal("rijden", lessons.Current);
        lessons.Update(0.1, default, false);
        Check.That(lessons.Current is null, "driving explained on foot");

        var hints = new Hints(() => "", _ => { });
        hints.Update(Hints.Quiet, "auto", false);
        hints.Update(Hints.Settle, "auto", false);
        Check.Equal("auto", hints.Current);
        hints.Update(0.1, null, false);
        Check.That(hints.Current is null, "car hint on foot");
    }

    [Test]
    public static void HintsAndPromptsBecomeCapsWithWords()
    {
        var hints = HudText.Hints("W A S D lopen · Shift rennen · G groeten · M kaart");
        Check.Equal(3, hints.Count);
        Check.Equal(new KeyHint("W A S D", "lopen"), hints[0]);
        var prompts = HudText.Prompts("E: instappen   F: Carillon");
        Check.Equal(2, prompts.Count);
        Check.Equal(new KeyHint("F", "Carillon"), prompts[1]);
        Check.Equal(new KeyHint("", "Houd vast om te wachten: nog even"), HudText.Prompts("Houd vast om te wachten: nog even")[0]);
    }

    [Test]
    public static void GoalBarDropsTheDistanceLine()
    {
        Check.Equal("Stap|Loop naar huis", string.Join('|', HudText.GoalLines("Stap\nLoop naar huis\n1873 m")));
        Check.Equal("Koop 5 m", string.Join('|', HudText.GoalLines("Koop 5 m")));
        Check.Equal((1, 4), HudText.Dots(1, 4));
        Check.Equal((0, 0), HudText.Dots(0, 1));
        Check.Equal((0, 0), HudText.Dots(2, 40));
    }

    [Test]
    public static void BlocksAndArrowSteps()
    {
        Check.Equal(0, HudText.Blocks(0));
        Check.Equal(1, HudText.Blocks(0.01));
        Check.Equal(3, HudText.Blocks(0.5));
        Check.Equal(5, HudText.Blocks(2));
        Check.Equal(0, HudText.ArrowDegrees(0));
        Check.Equal(270, HudText.ArrowDegrees(-Math.PI / 2));
    }

    [Test]
    public static void Formats()
    {
        Check.Equal("€1.250", UiFormat.Money(1250));
        Check.Equal("-€45", UiFormat.Money(-45));
        Check.Equal("09:05", UiFormat.Clock(545));
        Check.Equal("840 m", UiFormat.Distance(840));
        Check.Equal("1,2 km", UiFormat.Distance(1200));
    }

    [Test]
    public static void SevenTabsAndOwnedParts()
    {
        var menu = new MenuModel();
        menu.Open();
        Check.Equal(7, menu.VisibleTabs.Count);
        Check.Equal("nu", menu.Part.Id);
        menu.Select("bedrijven");
        Check.Equal("tekoop,voordelen", string.Join(",", menu.VisibleParts.Select(p => p.Id)));
        menu.SetOwned(["boerderij"]);
        Check.Equal("overzicht,boerderij,tekoop,voordelen", string.Join(",", menu.VisibleParts.Select(p => p.Id)));
        menu.StepTab(-4);
        Check.Equal("systeem", menu.Tab.Id);
        menu.StepTab(1);
        Check.Equal("nu", menu.Tab.Id);
        menu.Select("spelen", "werk");
        menu.Back();
        Check.That(menu.IsOpen && menu.Part.Id == "alles", "back goes to the first part");
        menu.Back();
        Check.That(!menu.IsOpen, "back closes");
    }

    [Test]
    public static void SessionAndPrestart()
    {
        var menu = new MenuModel();
        menu.Open("samen");
        Check.Equal("samen", string.Join(",", menu.VisibleParts.Select(p => p.Id)));
        menu.Session = true;
        Check.Equal("spelers,uitnodigen,sessie", string.Join(",", menu.VisibleParts.Select(p => p.Id)));
        menu.Session = false;
        menu.Prestart = true;
        menu.Open();
        Check.Equal("samen,systeem", string.Join(",", menu.VisibleTabs.Select(t => t.Id)));
        menu.Select("systeem");
        Check.Equal("instellingen,besturing,over", string.Join(",", menu.VisibleParts.Select(p => p.Id)));
    }

    [Test]
    public static void SavingAndLoadingThroughTheMenu()
    {
        using var folder = new SavingFolder();
        var store = new SaveStore(folder.Path, clock: new SavingClock());
        var (simulation, counter) = SavingSupport.Game(5);
        simulation.Leave(Other);
        var menu = new SaveMenu(store, simulation, Me, "een");
        var applied = 0;
        menu.Applied = _ => applied++;
        Check.That(menu.Save(null, "eerste").Ok, "save");
        counter.Value = 9;
        Check.That(menu.Save(null, "tweede").Ok, "save 2");
        Check.Equal("tweede", menu.Rows()[0].Name);
        Check.Equal(2, menu.Latest!.Value);
        Check.That(menu.Load(1).Ok, "load");
        Check.Equal(5, counter.Value);
        Check.Equal(1, applied);
        Check.That(simulation.Find(Me)!.Connected, "not rejoined");
        Check.That(menu.Delete(1).Ok && menu.Rows().Count == 1, "delete");
        Check.Equal(SaveMenu.Empty, menu.Load(1).Message);
    }

    [Test]
    public static void NobodyLoadsAloneOverTheOthers()
    {
        using var folder = new SavingFolder();
        var (simulation, counter) = SavingSupport.Game(5);
        var menu = new SaveMenu(new SaveStore(folder.Path), simulation, Me, "een");
        menu.Save(null, "x");
        counter.Value = 9;
        Check.Equal(SaveMenu.GroupDecides, menu.Load(1).Message);
        Check.Equal(9, counter.Value);
        simulation.Leave(Other);
        Check.That(menu.Load(1).Ok, "load alone");
    }

    [Test]
    public static void SettingsSurviveBrokenFilesAndBadValues()
    {
        using var folder = new SavingFolder();
        var path = Path.Combine(folder.Path, "settings.json");
        File.WriteAllText(path, "{ not json");
        var store = new SettingsStore(path);
        Check.Equal(new GameSettings(), store.Current);
        Check.That(store.Set(s => s with { Volume = 7, UiScale = double.NaN, Hud = HudMode.Minimal }), "write");
        var read = new SettingsStore(path).Current;
        Check.Equal(1.0, read.Volume);
        Check.Equal(1.0, read.UiScale);
        Check.Equal(HudMode.Minimal, read.Hud);
        File.WriteAllText(path, """{"Volume": 0.5, "Unknown": 1}""");
        Check.Equal(0.5, new SettingsStore(path).Current.Volume);
    }

    [Test]
    public static void EveryKeyOfTheUiHasDutchText()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !Directory.Exists(Path.Combine(dir.FullName, "text"))) dir = dir.Parent;
        var texts = new HashSet<string>();
        foreach (var file in Directory.EnumerateFiles(Path.Combine(dir!.FullName, "text"), "*.nl.json"))
            texts.UnionWith(JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(file))!.Keys);

        var used = new HashSet<string>();
        foreach (var tab in MenuModel.Tabs)
        {
            used.Add(tab.Label.Id);
            used.UnionWith(tab.Parts.Select(p => p.Label.Id));
        }
        var sources = Path.Combine(dir.FullName, "src", "Gde.Game", "Ui");
        foreach (var file in Directory.EnumerateFiles(sources, "*.cs", SearchOption.AllDirectories))
        {
            if (file.Contains($"{Path.DirectorySeparatorChar}Shops{Path.DirectorySeparatorChar}")) continue;
            foreach (System.Text.RegularExpressions.Match m in System.Text.RegularExpressions.Regex.Matches(File.ReadAllText(file), "\"(ui\\.[a-z0-9_.]*[a-z0-9_])\""))
                used.Add(m.Groups[1].Value);
        }
        var missing = used.Where(k => !texts.Contains(k)).ToList();
        Check.That(missing.Count == 0, "no text for " + string.Join(", ", missing));
    }
}
public static class UiAutosaveTests
{
    private static readonly PlayerId Me = new(1), Other = new(2);

    [Test]
    public static void SavesAfterAnEventAndNowAndThen()
    {
        var auto = new Autosave(Me);
        auto.Note(new MoneyChanged(Other, 5, new TextKey("x")));
        Check.That(!auto.Tick(Autosave.Cash, true), "somebody else's money");
        auto.Note(new MoneyChanged(Me, 5, new TextKey("x")));
        Check.That(!auto.Tick(Autosave.Cash - 1, true), "too early");
        Check.That(!auto.Tick(100, false), "not allowed");
        Check.That(auto.Tick(1, true), "no save");
        Check.That(!auto.Tick(Autosave.Every - 1, true) && auto.Tick(2, true), "no periodic save");
        auto.Failed();
        Check.That(auto.Tick(Autosave.Retry, true), "no retry");
    }

    [Test]
    public static void KeepsThreeAutosavesAndLeavesManualOnesAlone()
    {
        using var folder = new SavingFolder();
        var simulation = new Simulation();
        simulation.Join(Me, "een");
        var store = new SaveStore(folder.Path, clock: new SavingClock());
        var menu = new SaveMenu(store, simulation, Me, "een");
        menu.Save(null, "Mijn spel");
        for (var game = 0; game < 5; game++)
        {
            var next = new SaveMenu(store, simulation, Me, "een");
            next.Auto("Automatisch");
            next.Auto("Automatisch");
        }
        var rows = menu.Rows();
        Check.Equal(SaveMenu.AutoSlots, rows.Count(r => r.Name == "Automatisch"));
        Check.Equal(1, rows.Count(r => r.Name == "Mijn spel"));
    }

    [Test]
    public static void MessagesStayInTheLog()
    {
        var queue = new NoticeQueue { Clock = 600 };
        for (var i = 0; i < 60; i++) queue.Add(new(new TextKey($"m{i}")), 10);
        queue.Replace(new(new TextKey("ui.autosaved")), 10);
        Check.Equal(NoticeQueue.LogCapacity, queue.Log.Count);
        Check.That(queue.Log[^1].Notice.Text.Id == "m59" && queue.Log[^1].Clock == 600, "wrong last entry");
        queue.Clear();
        Check.Equal(0, queue.Log.Count);
    }
}
public static class UiNewGameTests
{
    private static readonly PlayerId Me = new(1);

    private sealed class EmptyWallet : IWallet
    {
        public long Balance(PlayerId player) => 0;
        public void Earn(PlayerId player, long amount, TextKey reason, SimContext context) { }
        public bool TrySpend(PlayerId player, long amount, TextKey reason, SimContext context) => false;
    }

    private static WardrobeCatalog Catalog() => WardrobeCatalog.Load(Path.Combine(RulesSource.Godot, "data-src", "wardrobe"));

    [Test]
    public static void NewGameSendsOnlyWhatWasChanged()
    {
        var choices = new NewGame(Me, Catalog());
        var creator = choices.Creator;
        Check.That(!choices.Commands().Any(), "the standard sends something");
        creator.Next("haarstijl");
        creator.Next("haarstijl", -1);
        Check.That(!choices.Commands().Any(), "there and back sends something");
        creator.Next("haarstijl");
        creator.Hero = Hero.Anita;
        Check.Equal("long", creator.Value("haarstijl"));
        creator.Next("haarkleur");
        // each character keeps its own choices
        var commands = choices.Commands().ToList();
        Check.That(commands is [ChooseHeroCommand { Hero: Hero.Anita }, Gde.Story.SwitchCharacter, CreateCharacterCommand { Hero: Hero.Tammo } his, CreateCharacterCommand { Hero: Hero.Anita } hers]
            && his.Values.ContainsKey("haarstijl") && hers.Values.ContainsKey("haarkleur"), "wrong commands");
    }

    [Test]
    public static void CreatorClothesStayDressedAndAreAccepted()
    {
        var catalog = Catalog();
        var creator = new Creator(catalog);
        creator.PickItem("shoes", "");
        Check.That(creator.Clothes().ContainsKey("shoes"), "shoes came off");
        creator.PickItem("top", "halter_minijurk");
        Check.That(creator.Dress() && !creator.Clothes().ContainsKey("bottom"), "a dress keeps the bottom");
        creator.PickItem("top", creator.Items("top").First(i => catalog.Item(i)!.Kind != "dress"));
        Check.That(creator.Clothes().ContainsKey("bottom"), "no bottom after the dress");
        creator.PickColor("top", catalog.Item(catalog.Parse(creator.Clothes()["top"])!.Value.Item.Id)!.Colors[^1]);
        creator.PickItem("outer", "");
        Check.That(ClothingRules.IsDressed(catalog, new Dictionary<string, string>(creator.Clothes())), "undressed without a jacket");
        creator.Set("gezicht", "volbaard");
        Check.That(creator.Worn().ContainsKey("face"), "no beard in the preview");

        // the game takes over exactly what the preview showed, for this player only
        var wardrobe = new WardrobeSystem(catalog, new EmptyWallet(), () => 1);
        var simulation = new Simulation();
        simulation.Add(wardrobe);
        simulation.Join(Me, "a");
        for (var round = 0; round < 12; round++)
        {
            creator.Random();
            var other = new PlayerId(10 + round);
            simulation.Join(other, "b");
            foreach (var command in creator.Commands(other)) simulation.Enqueue(command);
            simulation.Step();
            var worn = wardrobe.OwnOutfit(other);
            Check.That(creator.Worn().All(w => worn.GetValueOrDefault(w.Key) == w.Value), $"round {round}: the game differs from the preview");
        }
        Check.That(!wardrobe.Created(Me, Hero.Tammo), "someone else was made");
    }

    [Test]
    public static void TheMadeLookTravelsWithAGuest()
    {
        var catalog = Catalog();
        WardrobeSystem Game(out Simulation simulation)
        {
            var wardrobe = new WardrobeSystem(catalog, new EmptyWallet(), () => 1);
            simulation = new Simulation();
            simulation.Add(wardrobe);
            simulation.Join(Me, "a");
            return wardrobe;
        }

        var home = Game(out var own);
        var creator = new Creator(catalog) { Hero = Hero.Anita };
        creator.Set("haarkleur", "roze");
        foreach (var command in creator.Commands(Me)) own.Enqueue(command);
        own.Step();

        var host = Game(out _);
        Gde.Linked.Multiplayer.Carried.Unpack(Gde.Linked.Multiplayer.Carried.Pack(own.Save(), Me), Me, [host]);
        Check.Equal(home.OutfitCode(Me), host.OutfitCode(Me));
        Check.Equal(home.AppearanceCode(Me), host.AppearanceCode(Me));
    }

    [Test]
    public static void CreatorHasATextForEveryChoice()
    {
        var catalog = Catalog();
        var keys = RulesSource.Texts().Select(t => t.Key).ToHashSet();
        var creator = new Creator(catalog);
        foreach (var field in catalog.Appearance.Fields)
        {
            var options = creator.Options(field.Id);
            if (options.Length < 2) continue;
            Check.That(keys.Contains($"wardrobe.appearance.field.{field.Id}"), field.Id);
            // colours are swatches, their names are read out as help
            foreach (var o in options) Check.That(keys.Contains($"wardrobe.appearance.{field.Id}.{o.Id}"), $"{field.Id}.{o.Id}");
        }
    }
}
public static class UiFirstStepTests
{
    [Test]
    public static void EachCardComesOnceAndWaitsItsTurn()
    {
        var seen = "";
        var lessons = new Lessons(() => seen, s => seen = s);
        // a passenger is not told how to drive or walk
        var told = "";
        new Lessons(() => told, s => told = s).Update(Lessons.Pause, new LessonMoment(false, false, false, false, false, false, Riding: true), false);
        Check.Equal("", told);
        var onFoot = new LessonMoment(false, true, false, false, false, false);
        lessons.Update(100, onFoot, true);
        Check.That(lessons.Current is null, "a card while blocked");
        lessons.Update(Lessons.Pause, onFoot, false);
        Check.Equal("lopen", lessons.Current);
        lessons.Update(Lessons.Show, onFoot, false);
        lessons.Update(Lessons.Pause, onFoot, false);
        Check.Equal("doel", lessons.Current);
        lessons.Update(Lessons.Show, onFoot, false);
        lessons.Update(Lessons.Pause, onFoot with { Wanted = true }, false);
        Check.Equal("politie", lessons.Current);
        Check.Equal("lopen,doel,politie", seen);
        foreach (var id in Lessons.Ids) Check.That(RulesSource.Texts().Any(t => t.Key == $"ui.lesson.{id}"), $"no text for {id}");
    }

    [Test]
    public static void CompassPointsRelativeToTheCamera()
    {
        // camera yaw pi looks north (y is south); a goal to the east is then to the right
        var east = Bearing.To(0, 0, 100, 0, Math.PI);
        Check.That(Math.Abs(east.Arrow - Math.PI / 2) < 1e-9 && east.Wind == 2 && Math.Abs(east.North) < 1e-9 && east.Metres == 100, $"{east}");
        var south = Bearing.To(0, 0, 0, 50, 0);
        Check.That(Math.Abs(south.Arrow) < 1e-9 && south.Wind == 4, $"{south}");
    }

    [Test]
    public static void NewsOfAnOpenedWorldWaitsItsTurn()
    {
        var told = "";
        var lessons = new Lessons(() => told, s => told = s);
        var walking = new LessonMoment(false, false, false, false, false, false);
        lessons.Update(Lessons.Pause, walking, false);
        var first = lessons.Current;
        lessons.News(Lessons.Opened + "taxi");
        lessons.News(Lessons.Opened + "taxi");
        lessons.Update(1, walking, false);
        Check.Equal(first, lessons.Current, "one card at a time");
        lessons.Update(Lessons.Show, walking, false);
        lessons.Update(Lessons.Pause, walking with { Wanted = true }, false);
        Check.That(lessons.Current != "open.taxi", "not during a chase");
        lessons.Clear();
        lessons.News(Lessons.Opened + "taxi");
        lessons.Update(Lessons.Pause, walking, false);
        Check.Equal("open.taxi", lessons.Current);

        lessons.Clear();
        lessons.Quiet = true;
        lessons.News(Lessons.Opened + "bus");
        lessons.Update(Lessons.Pause, walking, false);
        Check.Equal("open.bus", lessons.Current, "with explanations off the news still comes");
        lessons.Update(Lessons.Show, walking, false);
        lessons.Update(Lessons.Pause, walking, false);
        Check.Equal(null, lessons.Current, "and no lesson");
    }

    [Test]
    public static void EveryWorldOfTheUnlockTableHasANameAndALine()
    {
        var Root = () => RulesSource.Godot;
        var data = Gde.Progress.UnlockData.Parse(File.ReadAllText(Path.Combine(Root(), "data-src", "progress", "unlock.json")));
        var texts = JsonNode.Parse(File.ReadAllText(Path.Combine(Root(), "text", "unlock.nl.json")))!.AsObject();
        var worlds = data.Worlds.Select(w => w.Id).ToHashSet();
        foreach (var world in worlds)
            Check.That(texts.ContainsKey("unlock." + world) && texts.ContainsKey("unlock.name." + world), "no text for " + world);
        foreach (var (of, world) in data.Jobs.Concat(data.Activities))
            Check.That(worlds.Contains(world), of + " belongs to a world that is not in the table: " + world);
    }
}
