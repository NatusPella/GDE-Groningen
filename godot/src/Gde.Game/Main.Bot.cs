using System.Globalization;
using Gde.Core;
using Godot;

namespace Gde.Game;

/// <summary>
/// A player that does anything, to find errors: --bot=seed presses and holds keys, opens screens, presses buttons,
/// starts activities and moves about; --bot-seconds=n then stops the game; --gcstress collects all the time, which brings
/// out objects the engine still uses but C# no longer holds. Every deed is printed, so that an error in
/// the log can be traced to what was done. Saves as a player does: run it with an own user directory.
/// </summary>
public partial class Main
{
    private Random? _bot;
    private double _botNext = 1, _botRelease, _botSeconds = 300;
    private readonly List<Key> _botHeld = [];

    private static readonly Key[] BotKeys =
    [
        Key.E, Key.E, Key.E, Key.F, Key.F, Key.H, Key.Q, Key.R, Key.Tab, Key.G, Key.O, Key.B, Key.T, Key.M, Key.J, Key.N,
        Key.Key1, Key.Key2, Key.Key3, Key.Key4, Key.Enter, Key.Escape, Key.Backspace, Key.C, Key.V, Key.X, Key.Z, Key.U,
        Key.I, Key.K, Key.L, Key.P, Key.Y, Key.Comma, Key.Period, Key.Up, Key.Down, Key.Left, Key.Right, Key.Pageup, Key.Pagedown,
    ];

    private static readonly string[] BotScreens =
    [
        "sheet:closet", "sheet:barber", "sheet:clothes", "sheet:business", "sheet:farm", "sheet:career", "sheet:album",
        "sheet:errands", "sheet:pets", "sheet:help", "sheet:playlists", "sheet:cheats", "sheet:journal", "sheet:failed",
        "counter:garage", "map", "map:province", "wheel", "photo", "cyclist", "mugging", "door", "rebind", "pause", "keep",
    ];

    private void SetupBot(Dictionary<string, string> args)
    {
        if (args.ContainsKey("--gcstress"))
            new System.Threading.Thread(() => { while (true) { GC.Collect(); GC.WaitForPendingFinalizers(); System.Threading.Thread.Sleep(15); } }) { IsBackground = true }.Start();
        if (!args.TryGetValue("--bot", out var seed)) return;
        _bot = new Random(int.Parse(seed, CultureInfo.InvariantCulture));
        _botSeconds = Number(args, "--bot-seconds", 300);
    }

    private void RunBot()
    {
        if (_bot is not { } random) return;
        if (_elapsed >= _botSeconds)
        {
            Quit();
            return;
        }
        if (_botHeld.Count > 0 && _elapsed >= _botRelease)
        {
            foreach (var held in _botHeld) BotKey(held, false);
            _botHeld.Clear();
        }
        if (_elapsed < _botNext) return;
        _botNext = _elapsed + 0.15 + random.NextDouble() * 0.8;
        var roll = random.Next(100);
        if (roll < 25) BotHold(random);
        else if (roll < 50) BotTap(BotKeys[random.Next(BotKeys.Length)]);
        else if (roll < 65) BotClick(random);
        else if (roll < 75) BotScreen(BotScreens[random.Next(BotScreens.Length)]);
        else if (roll < 80) BotScreen($"menu:{random.Next(8)}");
        else if (roll < 85)
        {
            var shops = _session.Economy.Catalog.Shops.Keys.ToList();
            BotScreen("counter:" + shops[random.Next(shops.Count)]);
        }
        else if (roll < 90)
        {
            var all = _session.Activities.Data.All;
            BotScreen("activity:" + all[random.Next(all.Count)].Id);
        }
        else if (roll < 93) BotScreen("cheat:" + CheatList.All[random.Next(CheatList.All.Length)].Id);
        else if (roll < 94) BotScreen($"wanted:{random.Next(6)}");
        else if (roll < 95 && _hud is not null && _ready)
        {
            GD.Print($"bot {_elapsed:0.0}: title");
            ToTitle();
        }
        else BotMove(random);
    }

    private void BotScreen(string screen)
    {
        // the title screen has no game behind it to act in
        if (!_ready || _hud?.Title is not null) return;
        GD.Print($"bot {_elapsed:0.0}: open {screen}");
        OpenScreen(screen);
    }

    private static void BotKey(Key key, bool down) =>
        Input.ParseInputEvent(new InputEventKey { PhysicalKeycode = key, Keycode = key, Pressed = down });

    private void BotTap(Key key)
    {
        // in photo mode this key opens the folder of the pictures
        if (key == Key.O && _photo.Active) return;
        GD.Print($"bot {_elapsed:0.0}: key {key}");
        BotKey(key, true);
        _botHeld.Add(key);
        _botRelease = _elapsed + 0.05;
        _botNext = Math.Max(_botNext, _botRelease);
    }

    private void BotHold(Random random)
    {
        Key[] keys = [random.Next(5) == 0 ? Key.S : Key.W];
        if (random.Next(2) == 0) keys = [.. keys, random.Next(2) == 0 ? Key.A : Key.D];
        if (random.Next(3) == 0) keys = [.. keys, random.Next(3) == 0 ? Key.Space : Key.Shift];
        var seconds = 0.5 + random.NextDouble() * 5;
        GD.Print($"bot {_elapsed:0.0}: hold {string.Join('+', keys)} {seconds:0.0} s");
        foreach (var key in keys)
        {
            BotKey(key, true);
            _botHeld.Add(key);
        }
        _botRelease = _elapsed + seconds;
        _botNext = _botRelease;
    }

    // What the bot leaves alone: stopping the game, what opens a browser or a folder outside it, "Meld dit" (the game
    // stands still behind that screen, and the bot with it) and what opens a session to others.
    private static readonly string[] BotLeaves =
    [
        "report.title", "report.open", "ui.k.report", "ui.k.problems", "title.report", "ui.load.report", "ui.e.save.quit", "ui.e.save.title",
        "release.download", "progressui.photos.view", "multiplayer.host", "multiplayer.join", "multiplayer.join.go",
        "multiplayer.public", "multiplayer.list.public",
    ];

    // a button on screen; never one of those
    private void BotClick(Random random)
    {
        var quit = T("ui.quit");
        var left = BotLeaves.Select(T).ToHashSet(StringComparer.OrdinalIgnoreCase);
        var buttons = Tree(GetTree().Root).OfType<BaseButton>().Where(b => b.IsVisibleInTree() && !b.Disabled
            && !Tree(b).Any(n => TextOf(n).Contains(quit, StringComparison.OrdinalIgnoreCase) || left.Contains(TextOf(n).Trim()))).ToList();
        if (buttons.Count == 0)
        {
            BotTap(Key.W);
            return;
        }
        var button = buttons[random.Next(buttons.Count)];
        GD.Print($"bot {_elapsed:0.0}: click {string.Join(' ', Tree(button).Select(TextOf).Where(t => t.Length > 0))} ({button.GetType().Name})");
        if (button.ToggleMode) button.ButtonPressed = !button.ButtonPressed;
        button.EmitSignal(BaseButton.SignalName.Pressed);
    }

    private void BotMove(Random random)
    {
        if (!_ready || _hud?.Title is not null || Guest) return;
        var spots = _session.Activities.Data.All.Select(a => _activities?.SpotOf(a.Id)).OfType<WorldPos>().ToList();
        var to = spots.Count > 0 && random.Next(2) == 0 ? spots[random.Next(spots.Count)]
            : new WorldPos(FocusX + random.Next(-800, 800), FocusY + random.Next(-800, 800));
        GD.Print($"bot {_elapsed:0.0}: move to {to.X:0},{to.Y:0}");
        Relocate(to);
    }
}
