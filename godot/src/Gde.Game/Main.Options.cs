using Gde.Challenge;
using Gde.Core;
using Gde.Game.Atmosphere;
using Gde.Game.Menu;
using Gde.Game.Ui;
using Gde.Settings;
using Godot;

namespace Gde.Game;

/// <summary>What the settings and the choices of a save change outside the menu, and the loading screen.</summary>
public partial class Main
{
    private float _fov = (float)GameSettings.DefaultFov, _shake = 1;
    private bool _fixedQuality;
    private LoadingScreen? _loading;

    private void SetupOptions(Hud hud)
    {
        hud.SettingsChanged += ApplyOptions;
        ApplyOptions(hud.Settings);
        hud.GameLoaded += UseSavedDifficulty;
        hud.CommandIssued += command =>
        {
            if (command is SetDifficultyOptionCommand option && DifficultyOptions.Find(option.Option) is { World: true } && _lan is { Online: true })
                Send(new Gde.Net.ProposeGroupVoteCommand(Me, ProfileSystem.Topic(option.Option, option.Value)));
            if (command is not SetDifficultyCommand set) return;
            _activities?.UseDifficulty(set.Difficulty);
            ProposeWorldDifficulty(set.Difficulty);
        };
        // chosen on the settings page: that is the difficulty of this save too
        _combat!.Command += command =>
        {
            // a guest too: how hard it is belongs to each player
            if (command is Gde.Combat.CombatSettingsCommand s && _session.Profile.Chosen(Me) != s.Difficulty)
            {
                Send(new SetDifficultyCommand(Me, s.Difficulty));
                _activities?.UseDifficulty(s.Difficulty);
                ProposeWorldDifficulty(s.Difficulty);
            }
        };
        _audio!.Sounded += (sound, at) =>
            hud.Heard(sound, at, new WorldPos(_originX + _camera.Position.X, _originY + _camera.Position.Z), _cameraYaw);
    }

    // police and traffic are everybody's: with others around that is a vote
    private void ProposeWorldDifficulty(Gde.Combat.Difficulty level)
    {
        if (_lan is { Online: true }) Send(new Gde.Net.ProposeGroupVoteCommand(Me, ProfileSystem.Topic(level)));
    }

    private (PlayerId Player, Multiplayer.LanRole Role, double Level) _rageTold;

    // how angry drivers may get is this player's own; told again after joining or a change of host, the game does not save it
    private void TellRoadRage()
    {
        if (_hud is null || Guest && !_guestEntered) return;
        var now = (Me, _lan?.Role ?? default, _hud.Settings.RageFactor);
        if (now == _rageTold) return;
        _rageTold = now;
        Send(new Gde.Traffic.SetRoadRage(Me, now.Item3));
    }

    private void UseSavedDifficulty()
    {
        if (_session.Profile.Chosen(Me) is not { } difficulty) return;
        _combat!.Choose(difficulty);
        _activities?.UseDifficulty(difficulty);
    }

    private void ApplyOptions(GameSettings settings)
    {
        _fov = (float)settings.Fov;
        _shake = (float)settings.ShakeFactor;
        // --quality is for measuring and screenshots: it wins
        if (!_fixedQuality) _atmosphere.SetQuality((QualityName)(int)settings.Graphics);
        _atmosphere.NoFlashes = settings.ReduceMotion;
        _atmosphere.ColourBlind = settings.Colors != ColorMode.Off;
        if (_nav is not null) _nav.ShowMinimap = settings.Minimap;
        _streamer.Reach = settings.ViewDistance switch { ViewDistance.Near => 0.6, ViewDistance.Far => 1.5, _ => 1 };
        if (_combat is not null) (_combat.Fov, _combat.Shake) = (_fov, _shake);
    }

    /// <summary>Without a built world there is nothing to play; say so instead of stopping on a black screen.</summary>
    private bool WorldPresent(string data, string world)
    {
        if (File.Exists(Path.Combine(data, "manifest.json")) && File.Exists(Path.Combine(world, "index.json"))) return true;
        AddChild(new LoadingScreen(Texts.Load(), () => GetTree().Quit()) { Error = "ui.load.no_world" });
        SetProcess(false);
        return false;
    }

    private void UpdateLoading(double x, double y)
    {
        if (_ready)
        {
            _loading?.QueueFree();
            _loading = null;
            return;
        }
        // a screenshot run looks at the world, not at this
        if (_hud is null || _hud.MenuOpen) return;
        if (_loading is null) AddChild(_loading = new LoadingScreen(_texts, Quit));
        _loading.Show(_streamer.Progress(x, y));
    }
}
