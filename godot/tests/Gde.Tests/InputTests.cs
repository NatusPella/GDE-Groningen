using Gde.Linked.Controls;

namespace Gde.Tests;

public static class InputTests
{
    private static string Data(string file) => File.ReadAllText(Path.Combine(RulesSource.Godot, "data-src", "input", file));

    private static ActionCatalog Catalog() => ActionCatalog.Parse(Data("actions.json"));

    private static InputCode Code(string text) => InputCode.Parse(text)!.Value;

    private static string Codes(Bindings b, string action, InputDevice device = InputDevice.Keyboard) => string.Join(' ', b.Of(action, device));

    private static void NoDoubleUse(Bindings b)
    {
        foreach (var device in new[] { InputDevice.Keyboard, InputDevice.Pad })
            foreach (var a in b.Catalog.Actions)
                foreach (var other in b.Catalog.Actions.Where(o => o != a && b.Catalog.Overlap(a.Context, o.Context)))
                    Check.That(!b.Of(a.Id, device).Intersect(b.Of(other.Id, device)).Any(), $"{a.Id} and {other.Id} share a code on {device}");
    }

    [Test]
    public static void DefaultsDoNotClashAndHaveNames()
    {
        var catalog = Catalog();
        NoDoubleUse(new Bindings(catalog));
        var keys = RulesSource.Texts().Select(t => t.Key).ToHashSet();
        foreach (var action in catalog.Actions) Check.That(keys.Contains(action.LabelKey), action.LabelKey);
    }

    [Test]
    public static void ThePadIsRecognisedByItsName()
    {
        foreach (var name in new[] { "Xbox Series Controller", "XInput Gamepad", "8BitDo Ultimate" }) Check.Equal(PadLayout.Letters, Glyphs.Recognise(name));
        foreach (var name in new[] { "DualSense Wireless Controller", "PS4 Controller" }) Check.Equal(PadLayout.Shapes, Glyphs.Recognise(name));
        foreach (var name in new[] { "Nintendo Switch Pro Controller", "Joy-Con (L/R)" }) Check.Equal(PadLayout.Swapped, Glyphs.Recognise(name));
        Check.Equal(PadLayout.Handheld, Glyphs.Recognise("Steam Deck Controller"));
    }

    [Test]
    public static void RebindingSwapsInsideTheContext()
    {
        var b = new Bindings(Catalog());
        var result = b.Rebind("foot_interact", Code("key:F"));
        Check.That(result.Done && result.Swapped.SequenceEqual(["foot_use"]), "swap");
        Check.Equal("key:F", Codes(b, "foot_interact"));
        Check.Equal("key:E", Codes(b, "foot_use"));
        Check.Equal("key:E", Codes(b, "vehicle_interact"), "another context is untouched");
        Check.That(b.Rebind("foot_run", Code("pad:rt")).Done, "pad");
        Check.Equal("pad:ls", Codes(b, "foot_attack", InputDevice.Pad));
        NoDoubleUse(b);
    }

    [Test]
    public static void FixedCodesStay()
    {
        var b = new Bindings(Catalog());
        Check.That(!b.Rebind("foot_use", Code("key:Escape")).Done, "reserved key");
        Check.That(!b.Rebind("foot_use", Code("key:F8")).Done, "function key");
        Check.That(!b.Rebind("foot_use", Code("pad:start")).Done, "start");
        Check.That(!b.Rebind("menu_accept", Code("key:P")).Done, "fixed action");
    }

    [Test]
    public static void ChoicesSurviveTheFile()
    {
        var profile = new InputProfile(Catalog());
        profile.Bindings.Rebind("map_toggle", Code("key:E"));
        profile.Options.LatchRun = true;
        profile.Options.Layout = PadLayout.Shapes;
        var path = Path.Combine(Path.GetTempPath(), $"gde-input-{Guid.NewGuid():N}.json");
        profile.Save(path);
        var copy = new InputProfile(Catalog());
        Check.That(copy.Load(path), "load");
        File.Delete(path);
        Check.Equal("key:E", Codes(copy.Bindings, "map_toggle"));
        Check.Equal("key:M", Codes(copy.Bindings, "foot_interact"));
        Check.That(copy.Options is { LatchRun: true, Layout: PadLayout.Shapes }, "options");
        NoDoubleUse(copy.Bindings);
    }

    [Test]
    public static void DamagedFilesAreRepaired()
    {
        var profile = new InputProfile(Catalog());
        Check.That(!profile.Read("{nonsense") && !profile.Read("{\"Version\":9}"), "damaged accepted");
        Check.That(profile.Read("""{"Version":1,"Keys":{"foot_use":["key:G","zzz"],"foot_talk":["key:G"],"unknown":["key:Z"],"pause":["key:Z"]},"Options":{"Deadzone":7}}"""), "read");
        Check.Equal("key:G", Codes(profile.Bindings, "foot_use"));
        Check.Equal("key:Escape", Codes(profile.Bindings, "pause"));
        Check.Equal(0.2, profile.Options.Deadzone);
        NoDoubleUse(profile.Bindings);
    }

    [Test]
    public static void ADefaultTakenByAnOlderChoiceMoves()
    {
        var profile = new InputProfile(Catalog());
        // the player had put "use" on G before "talk" existed
        profile.Read("""{"Version":1,"Keys":{"foot_use":["key:G"]}}""");
        Check.Equal("key:F", Codes(profile.Bindings, "foot_talk"));
    }

    [Test]
    public static void HintsFollowDeviceLayoutAndRebinding()
    {
        var b = new Bindings(Catalog());
        var device = InputDevice.Keyboard;
        var layout = PadLayout.Letters;
        var glyphs = new Glyphs(b, () => device, () => layout);
        var texts = RulesSource.Texts().ToDictionary(t => t.Key, t => t.Value);
        string Expand(string text, string context = "foot") => glyphs.Expand(text, k => texts[k], context);

        Check.Equal("E: instappen {0}", Expand("{E}: instappen {0}"));
        Check.Equal("W A S D", Expand("{WASD}"));
        b.Rebind("foot_interact", Code("key:I"));
        Check.Equal("I", Expand("{E}"));
        Check.Equal("E", Expand("{E}", "vehicle"));
        device = InputDevice.Pad;
        Check.Equal("Y / RT / LT", Expand("{E} / {LMB} / {RMB}"));
        layout = PadLayout.Shapes;
        Check.Equal("△ R2", Expand("{E} {action:foot_attack}"));
        layout = PadLayout.Swapped;
        Check.Equal("A", Expand("{action:menu_accept}"), "confirm is the right button");
        foreach (var key in texts.Keys.Where(k => k.StartsWith("input.hint.", StringComparison.Ordinal)))
            Check.That(!Expand(texts[key]).Contains('{'), key);
    }

    [Test]
    public static void SticksAreShaped()
    {
        Check.Equal((0.0, 0.0), Feel.Stick(0.1, 0.1, 0.2));
        Check.That(Math.Abs(Feel.Stick(0.97, 0, 0.2).X - 1) < 1e-9, "full before the edge");
        Check.That(Feel.Steer(0.5, 0.45) < 0.5 && Feel.Steer(-1, 0.45) == -1, "curve");
    }

    [Test]
    public static void TheMouseDoesNotStealThePadAtOnce()
    {
        var tracker = new DeviceTracker();
        tracker.Pad(10);
        Check.That(!tracker.Mouse(10.5, 50) && tracker.Current == InputDevice.Pad, "nudge");
        Check.That(tracker.Keyboard(10.6) && tracker.Current == InputDevice.Keyboard, "key");
    }

    [Test]
    public static void VibrationFollowsTheCurveAndAddsTwoJolts()
    {
        double At(Vibration v, double now) => v.Update(0, 0, 1, 0.1, now, out _)?.Weak ?? 0;
        var one = new Vibration(Data("haptics.json"));
        one.Event("bite", 0, 0);
        double start = At(one, 0), dip = At(one, 0.1);
        Check.That(start > 0.5 && dip < start, "a bite dips");
        var two = new Vibration(Data("haptics.json"));
        two.Event("shot", 0, 0);
        var alone = At(two, 0);
        var both = new Vibration(Data("haptics.json"));
        both.Event("shot", 0, 0);
        both.Event("enter", 0, 0);
        Check.That(At(both, 0) > alone && At(both, 0.2) == 0, "two add up under the cap and end");
    }

    [Test]
    public static void VibrationIsCappedEndsAndCanBeOff()
    {
        var v = new Vibration(Data("haptics.json"));
        Check.That(v.Event("impact", 1, 0), "event");
        Check.That(!v.Event("impact", 0, 0.01), "the same jolt again, weaker");
        Check.That(v.Event("shot", 0, 0.01), "a second kind of jolt adds up");
        Check.That(!v.Event("enter", 0, 0.01), "a third one weaker than both");
        var effect = v.Update(1, 1, 1, 0.1, 0.01, out _);
        Check.That(effect is { Strong: <= 0.6, Weak: <= 0.6 }, "cap");
        Check.That(v.Update(1, 1, 1, 0.01, 0.05, out _) is null, "gap");
        Check.That(v.Update(0, 0, 0, 0.1, 0.2, out var stop) is null && stop, "off stops at once");
        Check.That(new InputOptions { Rumble = false }.RumbleScale == 0, "rumble off");
        v.Update(0.2, 0.2, 1, 0.1, 1, out _);
        Check.Equal(0L, Check.Allocated(() => v.Update(0.2, 0.2, 1, 0.016, 1.02, out _)), "per frame");
    }
}
