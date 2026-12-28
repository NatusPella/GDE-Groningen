using System.Reflection;
using System.Text.Json;
using Gde.Combat;
using Gde.Linked.Controls;
using Gde.Linked.Settings;
using Gde.Settings;
using Gde.Ui;
using Gde.Vehicles;

namespace Gde.Tests;

public static class SettingsCatalogTests
{
    private static (SettingsStore Store, List<SettingRow> Rows) Fresh(InputOptions? input = null)
    {
        var store = new SettingsStore(Path.Combine(Directory.CreateTempSubdirectory("gde-set").FullName, "settings.json"));
        return (store, SettingsCatalog.Build(store, input ?? new InputOptions()));
    }

    [Test]
    public static void TheRadioStationIsAChoiceOnTheSoundPage()
    {
        string? station = null;
        var store = Fresh().Store;
        var rows = SettingsCatalog.Build(store, new InputOptions(), null, new RadioChoice(() => station, v => station = v));
        var row = rows.Single(r => r.Id == "radiostation");
        Check.Equal("sound", row.Group, "group");
        Check.Equal("off", row.Options[(int)row.Get()], "off");
        row.Set(1);
        Check.Equal(SettingsCatalog.Stations[1], station, "picked");
        row.Set(SettingsCatalog.Stations.Length - 1);
        Check.That(station is null, "off again");
        var keys = RulesSource.Texts().Select(x => x.Key).ToHashSet();
        RulesSource.NoFindings(Enumerable.Range(0, row.Options.Length).Select(row.Option).Append(row.Label).Append(row.Help).Where(k => !keys.Contains(k)), "tekst ontbreekt");
        var data = File.ReadAllText(Path.Combine(RulesSource.Godot, "data-src", "audio", "radio.json"));
        var open = Gde.Linked.Audio.RadioData.Parse(data).Channels.Where(c => c.Secret is null).Select(c => c.Id);
        Check.Equal(string.Join(",", open), string.Join(",", SettingsCatalog.Stations[..^1]), "every open station");
    }

    [Test]
    public static void EveryRowHasTextAnIconAndAGroup()
    {
        var keys = RulesSource.Texts().Select(t => t.Key).ToHashSet();
        var icons = JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(Path.Combine(RulesSource.Godot, "data-src", "ui", "icons.json")))!;
        var rows = Fresh().Rows;
        Check.Equal(rows.Count, rows.Select(r => r.Id).Distinct().Count(), "ids");
        var missing = rows.SelectMany(r => new[] { r.Label, r.Help }.Concat(Enumerable.Range(0, r.Options.Length).Select(r.Option)))
            .Concat(SettingsCatalog.Groups.Select(g => $"ui.group.{g.Id}"))
            .Where(k => !keys.Contains(k));
        RulesSource.NoFindings(missing, "tekst bij een instelling ontbreekt");
        RulesSource.NoFindings(rows.Select(r => r.Icon).Concat(SettingsCatalog.Groups.Select(g => g.Icon))
            .Where(i => !icons.TryGetValue(i, out var file) || !File.Exists(Path.Combine(RulesSource.Godot, "src", "Gde.Game", "Ui", "icons", file + ".svg"))), "icoon ontbreekt");
        foreach (var (group, _) in SettingsCatalog.Groups) Check.That(rows.Any(r => r.Group == group), $"group {group} is empty");
    }

    [Test]
    public static void EveryRowWritesReadsAndResets()
    {
        var (_, rows) = Fresh();
        foreach (var row in rows)
        {
            Check.That(!row.Changed, $"{row.Id} starts changed");
            var other = row.Kind == SettingKind.Slider ? (Math.Abs(row.Default - row.Max) < 1e-9 ? row.Min : row.Max) : row.Default > 0.5 ? 0 : 1;
            row.Set(other);
            Check.That(Math.Abs(row.Get() - other) < 1e-9, $"{row.Id} does not keep its value");
            row.Reset();
            Check.That(!row.Changed, $"{row.Id} does not reset");
        }
    }

    [Test]
    public static void ARowThatDoesNothingSaysWhy()
    {
        var keys = RulesSource.Texts().Select(t => t.Key).ToHashSet();
        var input = new InputOptions { Rumble = false };
        var (store, rows) = Fresh(input);
        store.Set(s => s with { Subtitles = false, Minimap = false, ReduceMotion = true, Graphics = GraphicsLevel.Laag, Lessons = false, Touch = TouchMode.Off, FirstPerson = true, Colors = ColorMode.Protanopia });
        foreach (var id in new[] { "subsize", "subback", "mapzoom", "shake", "bloom", "lessonicons", "touchsize", "cameradistance", "markershapes", "rumblestrength", "reduceflash" })
        {
            var why = rows.Single(r => r.Id == id).Why();
            Check.That(why is not null && keys.Contains(why), $"{id} gives no reason");
        }
    }

    /// <summary>A setting nobody reads does nothing: every property is read outside the record and its rows.</summary>
    [Test]
    public static void EverySettingHasAReader()
    {
        var code = string.Join('\n', RulesSource.Files("src", "*.cs")
            .Where(f => !f.EndsWith("GameSettings.cs", StringComparison.Ordinal) && !f.EndsWith("SettingsCatalog.cs", StringComparison.Ordinal))
            .Select(File.ReadAllText));
        // read through a property that sums them up
        var through = new Dictionary<string, string>
        {
            [nameof(GameSettings.Shake)] = nameof(GameSettings.ShakeFactor), [nameof(GameSettings.Rage)] = nameof(GameSettings.RageFactor),
            [nameof(GameSettings.ReduceFlash)] = nameof(GameSettings.NoFlashes), [nameof(GameSettings.TextSize)] = nameof(GameSettings.TextFactor),
            [nameof(GameSettings.CalmPrint)] = nameof(GameSettings.CalmPrint),
        };
        var unread = typeof(GameSettings).GetProperties(BindingFlags.Public | BindingFlags.Instance).Where(p => p.CanWrite)
            .Select(p => through.GetValueOrDefault(p.Name, p.Name))
            .Where(name => !System.Text.RegularExpressions.Regex.IsMatch(code, $@"\.{name}\b"));
        RulesSource.NoFindings(unread, "instelling zonder lezer");
    }

    [Test]
    public static void MenuIconsExist()
    {
        var icons = JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(Path.Combine(RulesSource.Godot, "data-src", "ui", "icons.json")))!;
        RulesSource.NoFindings(MenuModel.Tabs.Select(t => t.Icon).Concat(MenuModel.Tabs.SelectMany(t => t.Parts).Select(p => p.Icon))
            .Where(i => !icons.ContainsKey(i)), "icoon van het menu ontbreekt");
    }

    /// <summary>Every default key and button of the catalogue that has a Kenney character is in the map of its set.</summary>
    [Test]
    public static void KenneyNamesExist()
    {
        var folder = Path.Combine(RulesSource.Repo, "game", "fonts", "input");
        var maps = new[] { "keys", "xbox", "ps", "deck" }.ToDictionary(set => set,
            set => File.ReadLines(Path.Combine(folder, $"input-{set}-map.txt")).Select(l => l.Split(':')[0]).ToHashSet());
        var catalog = ActionCatalog.Parse(File.ReadAllText(Path.Combine(RulesSource.Godot, "data-src", "input", "actions.json")));
        var bindings = new Bindings(catalog);
        var missing = new List<string>();
        var drawn = 0;
        foreach (var layout in new[] { PadLayout.Letters, PadLayout.Shapes, PadLayout.Handheld })
        foreach (var device in new[] { InputDevice.Keyboard, InputDevice.Pad })
        {
            var glyphs = new Glyphs(bindings, () => device, () => layout);
            foreach (var action in catalog.Actions)
            {
                if (glyphs.Of(action.Id) is not { } glyph || KenneyNames.Of(glyph, layout) is not var (set, name)) continue;
                drawn++;
                if (!maps[set].Contains(name)) missing.Add($"{action.Id} {layout}: {name}");
            }
        }
        RulesSource.NoFindings(missing, "Kenney-teken ontbreekt");
        Check.That(drawn > 200, $"only {drawn} glyphs from the fonts");
    }

    [Test]
    public static void BigMomentsKeepOneAtATimeAndFitTheBudget()
    {
        var texts = RulesSource.Texts().ToDictionary(t => t.Key, t => t.Value);
        foreach (var kind in Enum.GetValues<MomentKind>())
        {
            var moment = BigMoment.Of(kind);
            foreach (var key in new[] { moment.Small, moment.Head, moment.Line }) Check.That(texts.ContainsKey(key.Id), key.Id);
            Check.That(texts[moment.Line.Id].Split(' ').Length <= 14, $"{kind}: too many words");
        }
        var queue = new BigMomentQueue();
        queue.Add(BigMoment.Of(MomentKind.ShiftDone));
        for (var i = 0; i < 5; i++) queue.Add(BigMoment.Of(i == 0 ? MomentKind.Passed : MomentKind.NewArea, "Paddepoel"));
        Check.Equal(BigMomentQueue.MaxWaiting, queue.Waiting);
        queue.Tick(100, held: true);
        Check.Equal(MomentKind.ShiftDone, queue.Current!.Kind);
        queue.Tick(10);
        Check.Equal(MomentKind.Passed, queue.Current!.Kind);
        Check.That(queue.FirstVisit("a") && !queue.FirstVisit("a"), "first visit");
    }

    [Test]
    public static void BrokenValuesFallBack()
    {
        var clean = new GameSettings
        {
            Brightness = double.NaN, Resolution = 3, SteerSensitivity = -1, CameraDistance = 99, MinimapZoom = 0,
            WorldColour = (WorldColourMode)9, Flight = (FlightMode)9, TextSize = (TextSize)9, HeliDeadZone = (HeliDeadZone)9,
        }.Clamped();
        Check.Equal(1.0, clean.Brightness);
        Check.Equal(1.0, clean.Resolution);
        Check.Equal(GameSettings.MinSteer, clean.SteerSensitivity);
        Check.Equal(GameSettings.MaxCameraDistance, clean.CameraDistance);
        Check.Equal(WorldColourMode.Subtle, clean.WorldColour);
        Check.Equal(FlightMode.Follow, clean.Flight);
        Check.Equal(TextSize.Normal, clean.TextSize);
        Check.Equal(HeliDeadZone.Normal, clean.HeliDeadZone);
    }

    [Test]
    public static void HandlingKeepsFullFullAndFollowsTheChoices()
    {
        var s = new GameSettings();
        Check.Equal(1.0, Handling.Steer(1, VehicleFamily.Car, s));
        Check.Equal(-1.0, Handling.Steer(-1, VehicleFamily.Helicopter, s));
        Check.Equal(0.0, Handling.Steer(0.05, VehicleFamily.Helicopter, s));
        Check.That(Handling.Steer(0.5, VehicleFamily.Car, s with { SteerSensitivity = 1.5 }) > 0.7, "sensitivity");
        Check.That(!Handling.Assist(VehicleFamily.Car, s with { DriftAssist = false }, Difficulty.Standaard), "drift");
        Check.That(!Handling.Assist(VehicleFamily.Motorcycle, s with { BikeAssist = false }, Difficulty.Standaard), "bike");
        Check.That(!Handling.Assist(VehicleFamily.Plane, s, Difficulty.Uitdagend), "flight follows difficulty");
        Check.That(Handling.Assist(VehicleFamily.Plane, s with { Flight = FlightMode.Relaxed }, Difficulty.Uitdagend), "relaxed");
        Check.Equal(0.0, Handling.Recenter(RecenterSpeed.Off));
        Check.Equal(10.0, Handling.SpeedFov(60, s));
        Check.Equal(0.0, Handling.SpeedFov(60, s with { SpeedFeel = false }));
    }

    [Test]
    public static void ResolutionStepsDownWhenSlowAndBackWhenWell()
    {
        var auto = new AutoResolution();
        for (var i = 0; i < 2000; i++) auto.Update(1.0 / 30, 1.0 / 60, true);
        Check.Equal(AutoResolution.Floor, Math.Round(auto.Scale, 2));
        for (var i = 0; i < 6000; i++) auto.Update(1.0 / 60, 1.0 / 60, true);
        Check.Equal(1.0, Math.Round(auto.Scale, 2));
        Check.Equal(1.0, auto.Update(1, 1.0 / 60, false));
        Check.Equal(0L, Check.Allocated(() => auto.Update(1.0 / 60, 1.0 / 60, true)));
    }

    [Test]
    public static void ReadingTimeStretchesNoticesAndHoldsCards()
    {
        var queue = new NoticeQueue { TimeFactor = 2 };
        queue.Add(new Notice(new("a")), 1);
        Check.Equal(8.0, queue.Duration);
        var seen = "";
        var lessons = new Lessons(() => seen, v => seen = v) { Hold = true };
        for (var i = 0; i < 100; i++) lessons.Update(1, new LessonMoment(false, false, false, false, false, false), false);
        Check.Equal("lopen", lessons.Current);
    }
}
