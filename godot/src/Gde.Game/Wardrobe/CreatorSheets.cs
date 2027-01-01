using System.Diagnostics;
using Gde.Game.Settings;
using Gde.Game.Ui;
using Gde.Settings;
using Gde.Ui;
using Gde.Wardrobe;
using Godot;

namespace Gde.Game.Wardrobe;

/// <summary>
/// The character creator on its own, without a world (--creator=dir[,part,...]): prints how long opening it and
/// filling each page takes and saves a picture of every page asked. To judge the screen and its tiles.
/// </summary>
public sealed partial class CreatorSheets(string output) : Node
{
    private CreatorScreen _screen = null!;

    public CreatorSheets() : this(".") { }

    public override async void _Ready()
    {
        var texts = Gde.Game.Ui.Texts.Load();
        var catalog = WardrobeCatalog.Load(GamePaths.DataSource("wardrobe"));
        await ToSignal(RenderingServer.Singleton, RenderingServer.SignalName.FramePostDraw);
        var clock = Stopwatch.StartNew();
        // --creator=dir,gsm,... is the window of a small phone held sideways
        if (output.Split(',').Contains("gsm"))
        {
            DisplayServer.WindowSetMode(DisplayServer.WindowMode.Windowed);
            DisplayServer.WindowSetSize(new Vector2I(1280, 590));
            await ToSignal(RenderingServer.Singleton, RenderingServer.SignalName.FramePostDraw);
        }
        // scaled as the game scales it in this window, so a phone size is judged as a phone shows it
        SettingsApplier.Fit(new GameSettings(), GetTree().Root);
        var creator = new Creator(catalog);
        // --creator=dir,vrouw,... looks at her
        if (output.Split(',').Contains("vrouw")) creator.Hero = Hero.Anita;
        // --creator=dir,film,... is the opening's creator: Tammo, or with vrouw Tessa who also says who is played
        var film = output.Split(',').Contains("film");
        _screen = new CreatorScreen(creator, texts) { Single = film, OverFilm = film, CanGoBack = !film, ChoosesWho = !film || creator.Hero == Hero.Anita, Playing = Hero.Tammo };
        AddChild(_screen);
        await ToSignal(RenderingServer.Singleton, RenderingServer.SignalName.FramePostDraw);
        GD.Print($"creator open: {clock.Elapsed.TotalMilliseconds:0} ms");
        var asked = output.Split(',');
        var folder = asked[0];
        Directory.CreateDirectory(folder);
        await Wait(30);
        Save(folder, "open");
        foreach (var part in asked[1..].Where(p => p is not ("vrouw" or "gsm" or "film")))
        {
            clock.Restart();
            if (part == "leave") _screen.Back();
            else _screen.Open(part);
            // a few frames for the layout, then until the tiles on screen are taken
            await Wait(3);
            await Filled();
            GD.Print($"creator {part}: {clock.Elapsed.TotalMilliseconds:0} ms");
            await Wait(2);
            Save(folder, part);
            var bar = _screen.Choices.GetVScrollBar();
            for (var n = 1; bar.Visible && _screen.Choices.ScrollVertical + bar.Page < bar.MaxValue - 1 && n < 20; n++)
            {
                _screen.Choices.ScrollVertical += (int)bar.Page - 40;
                await Wait(3);
                await Filled();
                await Wait(2);
                Save(folder, $"{part}-{n}");
            }
        }
        GetTree().Quit();
    }

    private async Task Wait(int frames)
    {
        for (var i = 0; i < frames; i++) await ToSignal(RenderingServer.Singleton, RenderingServer.SignalName.FramePostDraw);
    }

    // never for ever: a tile that does not come is seen on the picture
    private async Task Filled()
    {
        for (var i = 0; i < 1200 && !_screen.Settled; i++) await Wait(1);
    }

    private void Save(string folder, string name) => GetViewport().GetTexture().GetImage().SaveJpg(Path.Combine(folder, name + ".jpg"), 0.9f);
}
