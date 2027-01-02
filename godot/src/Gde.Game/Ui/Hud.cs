using Gde.Game.Controls;
using Gde.Core;
using Gde.Places;
using Gde.Police;
using Gde.Progress;
using Gde.Game.Settings;
using Gde.Economy;
using Gde.Story;
using Gde.Settings;
using Godot;

using Gde.Ui;

namespace Gde.Game.Ui;

/// <summary>
/// The whole interface of one local player: HUD, menu and title screen. Without <see cref="Connect"/> it
/// shows what the game pushes through <see cref="Show"/> and <see cref="Say"/>. With it, it reads the
/// systems itself and runs the save slots. It never pauses the world: the game asks <see cref="MenuOpen"/>.
/// </summary>
public partial class Hud : CanvasLayer
{
    private readonly Texts _texts;
    private readonly MenuModel _menuModel = new();
    private SettingsStore _settings = null!;
    private HudModel _model = new(new PlayerId(1));
    private UiSystems? _systems;
    private SaveMenu? _saves;
    private Autosave? _autosave;
    private Lessons _lessons = null!;
    private bool _paid, _missionDone;
    private Bearing? _bearing;
    private Control _root = null!;
    private HudView _view = null!;

    /// <summary>See HudView.PromptUnder.</summary>
    public string? PromptUnder(Vector2 at) => _view.PromptUnder(at);
    private PauseMenu _menu = null!;
    private TitleScreen? _title;
    /// <summary>Closes the screen that lies over the title screen.</summary>
    private Action? _closeSheet;
    private TextKey? _prompt, _help;
    private int? _kmh;
    private string? _goal, _promptText;
    private (long Money, int Stars, double Minutes)? _status;
    private Label _subtitle = null!;
    private readonly BigMomentQueue _moments = new();
    private BigMomentView _moment = null!;
    private bool _dashboard = true, _covered;
    private readonly List<(string Key, Action Chosen, Func<bool>? When)> _extra = [];

    public event Action? SaveChosen;
    public event Action? LoadChosen;
    public event Action? QuitChosen;
    public event Action? NewGameChosen;
    /// <summary>"Meld dit" in the menu or on the pause sheet.</summary>
    public event Action? ReportChosen;
    /// <summary>The report screen is up: the game holds as with a menu.</summary>
    public bool Reporting { get; set; }
    /// <summary>A session with others runs or is being set up or searched for.</summary>
    public Func<bool>? Online { get; set; }
    /// <summary>The world is not on screen as it is (loading, a film): no picture for a save now.</summary>
    public Func<bool>? Unfit { get; set; }
    /// <summary>Leaves the running game for the title screen; the game saves and leaves a session first.</summary>
    public Action? TitleRequested { get; set; }
    /// <summary>Opens the download of a newer version; null while there is none.</summary>
    public Func<Action?>? Update { get; set; }
    private bool _wasOnline;
    /// <summary>A saved game was applied to the simulation.</summary>
    public event Action? GameLoaded;
    /// <summary>The last game was taken up again from the title.</summary>
    public event Action? Continued;

    /// <summary>The page "waar waren we" opens after loading: the card does not say it a second time.</summary>
    public Func<bool>? RecapSheet { get; set; }
    /// <summary>An answer of this player that the game has to put into the simulation or send.</summary>
    public event Action<ICommand>? CommandIssued;

    public Hud() : this(Texts.Load()) { }

    public Hud(Texts texts) => _texts = texts;

    /// <summary>The player asked for reading time without a timer.</summary>
    public bool Untimed => _settings.Current.ReadingTime == ReadingTime.NoTimer;

    /// <summary>Something that "back" closes: a menu or a sheet, not the bare title screen.</summary>
    public bool Closable => _closeSheet is not null || _title is null && MenuOpen;

    /// <summary>An invitation waits for yes or no.</summary>
    public bool Invited => _title is null && _model.Invite is not null;

    public bool PauseOpen => _menuModel.IsOpen;

    public bool MenuOpen => _menuModel.IsOpen || _title is not null || _sheet is not null || Reporting || _ownCreator is not null;

    /// <summary>For the camera (mouse sensitivity, inverted look) and the map (minimap on or off).</summary>
    public GameSettings Settings => _settings.Current;

    /// <summary>A setting changed by a key in the game, so that it stays.</summary>
    public void Change(Func<GameSettings, GameSettings> change) => _settings.Set(change);

    private string? _firstStartAdvice;

    /// <summary>Said once, when the player is in the world.</summary>
    public void SayFirstStartAdvice()
    {
        if (_firstStartAdvice is { } advice) SayText(advice);
        _firstStartAdvice = null;
    }

    public override void _Ready()
    {
        // over every other layer: the menu and the title screen cover what the game shows
        Layer = 8;
        _settings = new SettingsStore(ProjectSettings.GlobalizePath("user://settings.json"));
        _settings.Failed += () => Say(Gde.Saving.SavingTexts.SettingsFailed.Id);
        // a first start says which picture was chosen for this graphics card (gfxprofile.js)
        if (!File.Exists(ProjectSettings.GlobalizePath("user://settings.json")))
            _firstStartAdvice = string.Format(Gde.Core.DutchCulture.Culture, _texts[new TextKey("ui.advice.video")], RenderingServer.GetVideoAdapterName());
        _lessons = new Lessons(() => _settings.Current.SeenLessons, seen => _settings.Set(s => s with { SeenLessons = seen }));
        _root = new Control { MouseFilter = Control.MouseFilterEnum.Ignore };
        _root.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        AddChild(_root);
        AddChild(new HudReferee());
        _view = new HudView(_model, _texts)
        {
            Seen = () => _settings.Current.SeenLessons,
            KeyUsed = key => _settings.Set(s => s with { SeenLessons = KeyLearning.Used(s.SeenLessons, key) }),
        };
        _hurt = HurtEdge();
        _root.AddChild(_hurt);
        _root.AddChild(_view);
        _root.AddChild(_moment = new BigMomentView(_moments, _texts));
        // under the menu: subtitles of films and talk
        _subtitle = UiTheme.Label("", 28, true, UiTheme.Paper);
        _subtitle.HorizontalAlignment = HorizontalAlignment.Center;
        _subtitle.VerticalAlignment = VerticalAlignment.Bottom;
        _subtitle.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        _subtitle.AddThemeConstantOverride("outline_size", 8);
        UiTheme.Tint(_subtitle, "font_outline_color", UiTheme.Ink);
        (_subtitle.AnchorLeft, _subtitle.AnchorTop, _subtitle.AnchorRight, _subtitle.AnchorBottom) = (0.2f, 0.6f, 0.8f, 0.8f);
        _root.AddChild(_subtitle);
        _menu = new PauseMenu(_menuModel, _texts) { Page = Page, Lines = SearchLines, Chosen = Jump, Report = () => Callable.From(() => ReportChosen?.Invoke()).CallDeferred() };
        _root.AddChild(_menu);
        SetupAids();
        _settings.Changed += Apply;
        var renderer = _settings.Current.Renderer;
        _settings.Changed += now => { if (now.Renderer != renderer) Rendering.RendererSwitch.Chosen(renderer = now.Renderer); };
        Fit();
        GetTree().Root.SizeChanged += Fit;
        // another device or other bindings: what names a key changes
        if (GameInput.Shared is { } keys) keys.Changed += KeysChanged;
        Apply(_settings.Current);
    }

    public void Connect(UiSystems systems)
    {
        _systems = systems;
        _model = new HudModel(systems.Player) { Mode = _settings.Current.Hud, DoneText = systems.DoneText, CardSaysDone = systems.StepCard is not null, Words = key => _texts[key] };
        _model.Notices.Level = _settings.Current.Notices;
        _view.Use(_model);
        _saves = systems.Saves is null ? null : new SaveMenu(systems.Saves, systems.Simulation, systems.Player, systems.PlayerName, systems.Identity)
        {
            Capture = systems.CaptureSave,
            GuestOwn = systems.GuestSave,
            Settings = _settings,
            OldChoices = old =>
            {
                Release.ReleaseNode.TakeOver(old);
                if (Gde.Settings.JsSettings.GoreRefused(old))
                {
                    Combat.CombatOptions.Shared.ShowGore = false;
                    Combat.CombatOptions.Shared.Save();
                }
                if (GameInput.Shared is not { } input) return;
                Controls.JsInput.Apply(input.Profile.Options, old);
                input.Apply();
            },
            ChoiceFolder = ProjectSettings.GlobalizePath("user://"),
            ChoicesRestored = files =>
            {
                Combat.CombatOptions.Reload();
                Release.ReleaseNode.Reload();
                GameInput.Shared?.Reload();
                systems.ReloadChoices?.Invoke();
                if (files.Contains("settings.json")) _settings.Reload();
            },
            Applied = systems.ApplySave,
            Wrote = Photograph,
            Seated = systems.Seated,
            Here = systems.Here,
        };
        _autosave = _saves is null ? null : new Autosave(systems.Player);
        if (_saves is not null) systems.Pages["opslaan"] = () => SaveBody(false);
        systems.Audio?.Invoke(_settings.Current);
    }

    /// <summary>Back to the title screen: "Hoofdmenu", also from the loading screen.</summary>
    public void ToTitle() => TitleRequested?.Invoke();

    private void Fit() => SettingsApplier.Fit(_settings.Current, GetTree().Root);

    private void Apply(GameSettings settings)
    {
        SettingsApplier.Apply(settings, GetTree().Root);
        _model.Mode = settings.Hud;
        _model.Notices.Level = settings.Notices;
        (_model.Notices.TimeFactor, _model.Notices.Hold) = (settings.ReadingFactor, settings.ReadingTime == ReadingTime.NoTimer);
        _lessons.Hold = _hints.Hold = settings.ReadingTime == ReadingTime.NoTimer;
        (_view.KeyHints, _view.LessonIcons) = (settings.KeyHints, settings.LessonIcons);
        UiTheme.UseColors(settings.Colors);
        if (settings.MarkerShapes) UiTheme.ExtraShapes = true;
        UiTheme.ReducedMotion = settings.ReduceMotion;
        UiMotion.Still = settings.StillInterface;
        var window = GetTree().Root;
        UiTheme.UseText(window, (float)Gde.Ui.ScreenLayout.TextFactor(window.Size.X, window.Size.Y, settings.UiScale, settings.TextFactor));
        UiTheme.UseCalm(settings.CalmPrint);
        if (GameInput.Shared is { } input) input.ReduceMotion = settings.ReduceMotion;
        _view.Refresh(true);
        ApplyAids(settings);
        _systems?.Audio?.Invoke(settings);
        SettingsChanged?.Invoke(settings);
    }

    public void SetMenu(bool open)
    {
        if (open) OpenMenu();
        else
        {
            DropSheet();
            _menuModel.Close();
            MenuChanged();
        }
    }

    /// <summary>The name of a tab by its place in the menu, for the command line.</summary>
    /// <summary>"tab/part" of the open menu, for scripted runs.</summary>
    public string? MenuPlace => _menuModel.IsOpen ? $"{_menuModel.Tab.Id}/{_menuModel.Part.Id}" : _sheet is not null ? "pause-sheet" : null;

    public string? TabId(int index) => _menuModel.VisibleTabs.ElementAtOrDefault(index)?.Id;

    public void OpenMenu(string? tab = null, string? part = null)
    {
        DropSheet();
        if (_systems is not null)
        {
            (_menuModel.Session, _menuModel.Guest) = (InSession, _systems.Guest?.Invoke() ?? false);
            if (_systems.Owned is { } owned) _menuModel.SetOwned(owned());
        }
        _menuModel.Open(tab, part);
        MenuChanged();
    }

    internal bool InSession => _systems?.InSession?.Invoke() ?? _systems?.Simulation.Players.Count(p => p.Connected) > 1;

    // a session can start or end while the menu or the title screen is up
    private void FollowSession()
    {
        if (_systems?.InSession is null) return;
        var (session, guest) = (InSession, _systems.Guest?.Invoke() ?? false);
        var online = Online?.Invoke() ?? session;
        if (_title is not null && online && !_wasOnline) TakeOwnGameAlong();
        _wasOnline = online;
        if (session == _menuModel.Session && guest == _menuModel.Guest) return;
        (_menuModel.Session, _menuModel.Guest) = (session, guest);
        if (_menuModel.IsOpen) _menu.Refresh();
    }

    private void MenuChanged()
    {
        _model.Peek();
        _menu.Refresh();
        var open = MenuOpen;
        ShowView();
        _subtitle.Visible = !open;
        MouseGrab.Set(!open);
        if (!_menuModel.IsOpen) _title?.Focus();
    }

    public void ShowTitle()
    {
        if (_title is not null) return;
        _ownLoaded = false;
        _menuModel.Close();
        _menuModel.Prestart = true;
        _wasOnline = Online?.Invoke() ?? false;
        _title = CreateTitle();
        _title.ContinueChosen += Continue;
        _title.NewGameChosen += ShowNewGame;
        _title.SavedGamesChosen += ShowSavedGames;
        _title.TogetherChosen += ShowTogether;
        _title.SettingsChosen += () => OpenMenu("systeem", "instellingen");
        _title.AboutChosen += () => OpenMenu("systeem", "over");
        _title.NewsChosen += OpenNews;
        _title.QuitChosen += () => QuitChosen?.Invoke();
        CheckNews();
        _root.AddChild(_title);
        _root.MoveChild(_title, _menu.GetIndex());
        MenuChanged();
    }

    private void Continue()
    {
        if (_saves?.Latest is not { } slot) return;
        if (InSession && _systems!.ProposeLoad is not null)
        {
            Propose(slot);
            return;
        }
        var result = _saves.Load(slot);
        if (result.Ok)
        {
            OnLoaded(result.Message);
            Recap();
            Continued?.Invoke();
        }
        else Say(result.Message.Id);
    }

    // loading in a session: the group votes (ADR 0069); the menu makes way for the question
    private void Propose(int slot)
    {
        if (_title is not null) CloseTitle();
        else SetMenu(false);
        Say("ui.save.group");
        _systems!.ProposeLoad!(slot);
    }

    private Action<int>? Proposal => _systems?.ProposeLoad is null ? null : slot => Callable.From(() => Propose(slot)).CallDeferred();

    /// <summary>The group loaded a saved game in the world this screen runs.</summary>
    public void GroupLoaded() => OnLoaded(SaveMenu.Loaded);

    private readonly QuickLoad _quickLoad = new();

    /// <summary>The quick save key: the same slot as "Nu opslaan".</summary>
    public void SaveQuick()
    {
        if (_saves is null || _title is not null || (Unfit?.Invoke() ?? false)) return;
        Say(_saves.Quick(_texts[new("ui.save.name")]).Message.Id);
    }

    /// <summary>The quick load key, twice. With others in the session the group decides, as in the menu.</summary>
    public void LoadQuick()
    {
        if (_saves is null || _title is not null) return;
        if (_saves.Latest is null) Say(SaveMenu.Empty.Id);
        else if (_quickLoad.Press(Time.GetTicksMsec() / 1000.0)) Continue();
        else Say("ui.quick.again");
    }

    // back in a saved game: what the story was about and what the goal is now; only for whoever continues
    private void Recap()
    {
        if (RecapSheet?.Invoke() ?? false) return;
        if (_systems?.Story?.CurrentStep(_systems.Player) is not { Lead: { } lead } step) return;
        _moments.Add(BigMoment.Of(MomentKind.Recap, _texts[new TextKey(step.Title)]) with { Line = new TextKey(lead) });
    }

    private void ShowNewGame()
    {
        if (_systems?.Looks is not { } looks)
        {
            StartNewGame(null);
            return;
        }
        var choices = new NewGame(_systems.Player, looks);
        var screen = new NewGameScreen(choices, _texts, () => _closeSheet?.Invoke(), _settings);
        screen.Started += () => StartNewGame(choices);
        OverTitle(screen);
    }

    private Wardrobe.CreatorScreen? _ownCreator;

    /// <summary>A new story began from the title screen: its two characters are still to be made.</summary>
    public event Action? CreatorsDue;

    /// <summary>Whether a story step is an errand rather than a mission, for the explanation cards.</summary>
    public Func<string, bool>? IsActivity { get; set; }

    /// <summary>A creator over the game or a film, on this screen only, so nobody else waits.</summary>
    public void ShowOwnCreator(Wardrobe.CreatorScreen screen, Action done)
    {
        _ownCreator = screen;
        screen.Done += () => { CloseOwnCreator(); done(); };
        screen.Skipped += CloseOwnCreator;
        // back goes through the screen, which asks before it throws anything away
        _closeSheet = screen.Back;
        _root.AddChild(screen);
        MenuChanged();
    }

    /// <summary>Takes the joiner's creator away, also when the session ends under it.</summary>
    public void CloseOwnCreator()
    {
        if (_ownCreator is not { } screen) return;
        (_ownCreator, _closeSheet) = (null, null);
        screen.QueueFree();
        MenuChanged();
    }

    private void StartNewGame(NewGame? choices)
    {
        CloseTitle();
        _saves?.Forget();
        _autosave?.Reset();
        _model.Notices.Clear();
        _moments.Clear();
        // first the fresh game, which drops what was waiting; then the choices for it
        NewGameChosen?.Invoke();
        if (choices is null) return;
        _systems!.ChooseDifficulty?.Invoke(choices.Difficulty);
        CommandIssued?.Invoke(new Menu.SetDifficultyCommand(_systems.Player, choices.Difficulty));
        // Tammo and Tessa are made where the opening first shows them
        CreatorsDue?.Invoke();
    }

    // the slot cards over the title screen, without the in-game tabs
    private void ShowSavedGames()
    {
        var before = (_saves?.Rows().Count, _saves?.Latest);
        var sheet = new TitleSheet(_texts[new("title.games")], () => _closeSheet?.Invoke());
        var page = SaveBody(true);
        sheet.Body.AddChild(page);
        // deleted or renamed games change what the title screen shows
        OverTitle(sheet, () =>
        {
            if (before == (_saves?.Rows().Count, _saves?.Latest)) return;
            _title?.QueueFree();
            _title = null;
            ShowTitle();
        });
    }

    // opening the choice loads nothing; FollowSession brings the own game along once it is made
    private void ShowTogether()
    {
        var sheet = new TitleSheet(_texts[new("ui.title.together")], () => _closeSheet?.Invoke());
        var scroll = new ScrollContainer { ScrollHintMode = ScrollContainer.ScrollHintModeEnum.All, CustomMinimumSize = new Vector2(0, 420), FollowFocus = true, HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled };
        var page = _systems?.Pages.TryGetValue("samen", out var own) == true ? own() : Text("ui.not_yet");
        page.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
        scroll.AddChild(page);
        sheet.Body.AddChild(scroll);
        OverTitle(sheet);
        // the first choice in hand, not the cross
        if (page.FindChildren("*", nameof(Button), true, false).OfType<Button>().FirstOrDefault(b => !b.Disabled) is { } first)
            first.CallDeferred(Control.MethodName.GrabFocus);
        else sheet.FocusClose();
    }

    private bool _ownLoaded;

    /// <summary>From the title screen: the own game is loaded before a session opens or is joined.</summary>
    public void LoadOwnGame()
    {
        if (_title is null || _ownLoaded) return;
        _ownLoaded = true;
        var name = _systems!.Simulation.Find(_systems.Player)?.Name;
        Continue();
        if (name is not null && _systems.Simulation.Find(_systems.Player) is { } me) me.Name = name;
    }

    /// <summary>This side plays another seat from now on (it took over hosting).</summary>
    public void PlayAs(Gde.Core.PlayerId seat) => _saves?.PlayAs(seat);

    // playing together is done with one's own game: what is earned there goes back into it
    private void TakeOwnGameAlong()
    {
        LoadOwnGame();
        _ownLoaded = false;
        if (_title is not null) CloseTitle();
        OpenMenu("samen");
    }

    // the save slots as cards, on the menu page and over the title screen
    private Control SaveBody(bool loadOnly)
    {
        // a guest sees the world of the group: nothing to save here, but a game of their own can be proposed
        var visiting = _systems!.Guest?.Invoke() == true;
        var screen = new SaveScreen(_saves!, _texts)
        {
            LoadOnly = loadOnly || visiting, ProposeLoad = Proposal, NoLoad = InSession,
            Autosaves = () => _settings.Current.Autosave,
            ToTitle = loadOnly ? null : () => LeaveIfKept(ToTitle),
            Quit = () => LeaveIfKept(() => QuitChosen?.Invoke()),
            Fresh = loadOnly && !visiting ? () => { _closeSheet?.Invoke(); ShowNewGame(); } : null,
        };
        screen.Loaded += OnLoaded;
        return screen;
    }

    private void OverTitle(Control sheet, Action? closed = null)
    {
        _closeSheet?.Invoke();
        _closeSheet = () =>
        {
            _closeSheet = null;
            sheet.QueueFree();
            _title?.Sheeted(false);
            _title?.Focus();
            closed?.Invoke();
        };
        _title!.AddChild(sheet);
        _title.Sheeted(true);
    }

    private void CloseTitle()
    {
        _closeSheet = null;
        _title?.QueueFree();
        _title = null;
        _menuModel.Prestart = false;
        SetMenu(false);
    }

    /// <summary>When the load that just ended began.</summary>
    public DateTime? LoadStarted => _saves?.LoadStarted;

    private void OnLoaded(TextKey message)
    {
        CloseTitle();
        _model.Notices.Clear();
        _moments.Clear();
        _autosave?.Reset();
        Say(message.Id);
        GameLoaded?.Invoke();
    }

    public void Say(string key)
    {
        var text = new TextKey(key);
        _model.Notices.Replace(new Notice(text), _texts[text].Length);
    }

    /// <summary>An already translated and formatted message; an unknown key is shown as it is.</summary>
    public void SayText(string text) => _model.Notices.Replace(new Notice(new TextKey(text)), text.Length);

    /// <summary>Notices and invitations from one event; also for events that came over the network.</summary>
    /// <summary>A lesson, a hint or a practice card is on screen.</summary>
    public bool CardShowing => _lessons?.Current is not null || _hints?.Current is not null || _practice is { Current: not null };

    public void Observe(IEvent happened)
    {
        if (happened is Gde.Progress.WorldOpened opened && opened.Player == _model.Player) _lessons.News(Lessons.Opened + opened.World);
        _autosave?.Note(happened);
        if (happened is MoneyChanged money && money.Player == _model.Player) _paid = true;
        if (happened is StepCompleted done && done.Player == _model.Player && done.Step != HudModel.OpeningStep && IsActivity?.Invoke(done.Step) != true) _missionDone = true;
        if (Moment(happened) is { } moment) _moments.Add(moment);
        // how to shake off the police, told once, the first time they are after this player
        if (happened is WantedChanged wanted && wanted.Player == _model.Player && wanted.Stars > wanted.Previous && _settings.Current.Lessons
            && !_settings.Current.SeenLessons.Contains(PoliceLesson, StringComparison.Ordinal))
        {
            _settings.Set(s => s with { SeenLessons = s.SeenLessons + PoliceLesson });
            Say("ui.police.tip");
        }
        _observed[0] = happened;
        _model.On(_observed, key => _texts[key].Length);
    }

    private const string PoliceLesson = "police.lose;";

    // only what happened to this player
    private BigMoment? Moment(IEvent happened)
    {
        var me = _model.Player;
        return happened switch
        {
            StepCompleted e when e.Player == me && e.Step != HudModel.OpeningStep => _systems?.StepCard?.Invoke(e) ?? BigMoment.Of(MomentKind.Passed, reward: e.Reward),
            StageStarted { Stage: 0 } e when e.Player == me && e.Step != HudModel.OpeningStep => _systems?.StepCard?.Invoke(e),
            PaceMilestoneReached e when e.Player == me => BigMoment.Of(MomentKind.Milestone, _texts[e.Name], e.Bonus),
            MissionFailed e when e.Player == me => _systems?.StepCard?.Invoke(e) ?? (e.Reason is { } why
                ? BigMoment.Of(MomentKind.Failed) with { Line = why } : BigMoment.Of(MomentKind.Failed)),
            WantedChanged e when e.Player == me && e.Stars != e.Previous =>
                BigMoment.Of(e.Stars > e.Previous ? MomentKind.WantedUp : MomentKind.WantedDown, stars: e.Stars),
            JobEnded e when e.Members.Contains(me) => BigMoment.Of(MomentKind.ShiftDone) with { Line = e.Reason },
            MilestoneReached e when e.Player == me => BigMoment.Of(MomentKind.Milestone),
            AchievementUnlocked e when e.Player == me && _systems?.AchievementName?.Invoke(e.Id) is { } name => BigMoment.Of(MomentKind.Milestone, name),
            AreaEntered { Level: AreaLevel.Neighbourhood, Area: { } area } e when e.Player == me && _moments.FirstVisit(area)
                && _systems?.AreaName?.Invoke(area) is { } place => BigMoment.Of(MomentKind.NewArea, place),
            // a sight or viewpoint arrives in the same spot as a new district (game/js/sightingnotice.js)
            Gde.Activities.ItemDiscovered { Set: "herkenningspunten" or "uitkijkpunten" } e when e.Player == me
                && _texts[new TextKey($"activities.item.{e.Set}.{e.Item}")] is var sight && !sight.StartsWith("activities.", StringComparison.Ordinal)
                => BigMoment.Of(MomentKind.NewArea, sight),
            _ => null,
        };
    }

    private readonly IEvent[] _observed = new IEvent[1];

    /// <summary>A prompt that is already text, over the one of <see cref="Show"/>.</summary>
    public void Prompt(string text) => _promptText = text;

    public void Goal(string text) => _goal = text;

    /// <summary>The goal of the running side job (SideJobController.Goal), or null.</summary>
    public void Shift(Gde.Game.SideJobs.SideJobGoal? goal) => _shift = goal;

    public void Status(long money, int stars, TimeSpan time) => _status = (money, stars, time.TotalMinutes);

    /// <summary>Off while a film plays. Messages, subtitles and the menu stay.</summary>
    public void Dashboard(bool visible)
    {
        _dashboard = visible;
        ShowView();
    }

    /// <summary>Another screen is open (map, phone, counter, sheet): the plates make room for it.</summary>
    public void Cover(bool covered)
    {
        if (_covered == covered) return;
        _covered = covered;
        ShowView();
    }

    private void ShowView() => _view.Visible = _dashboard && !_covered && !MenuOpen;

    // badly hurt: the edges go red (#436)
    private TextureRect _hurt = null!;

    private static TextureRect HurtEdge()
    {
        var fade = new Gradient { Offsets = [0.38f, 0.78f, 1], Colors = [new(0.47f, 0, 0, 0), new(0.47f, 0, 0, 0.55f), new(0.27f, 0, 0, 0.85f)] };
        var edge = new TextureRect
        {
            Texture = new GradientTexture2D { Gradient = fade, Fill = GradientTexture2D.FillEnum.Radial, FillFrom = new(0.5f, 0.5f), FillTo = new(1, 1), Width = 256, Height = 256 },
            ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize, MouseFilter = Control.MouseFilterEnum.Ignore, Visible = false,
        };
        edge.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        return edge;
    }

    /// <summary>An extra line on the first menu page. Choosing it closes the menu.</summary>
    /// <param name="when">Leaves the line out while it could do nothing.</param>
    public void AddMenu(string key, Action chosen, Func<bool>? when = null) => _extra.Add((key, chosen, when));

    /// <summary>The player is inside a home: a car waiting outside shows no dial.</summary>
    public bool Indoors { get; set; }

    /// <summary>What only the presentation knows: the prompt, the help line and the speed.</summary>
    public void Show(string? promptKey, string? helpKey, int? kmh)
    {
        _prompt = promptKey is null ? null : new TextKey(promptKey);
        _help = helpKey is null ? null : new TextKey(helpKey);
        _kmh = kmh;
    }

    public override void _Process(double delta)
    {
        var input = _systems is { } s ? HudReadout.From(s.Player, s.Wallet, s.Police, s.Story, s.Vehicles) : default;
        input.ClockMinutes = _systems?.ClockMinutes?.Invoke();
        input.Day = _systems?.DayName?.Invoke();
        input.Health = _systems?.Health?.Invoke();
        input.Armor = _systems?.Armor?.Invoke();
        if (_systems?.Weapon?.Invoke() is { } weapon) (input.Weapon, input.Rounds) = (weapon.Name, weapon.Rounds);
        input.Kmh = Indoors ? null : input.Kmh ?? _kmh;
        input.Prompt = _prompt;
        input.Help = _help;
        input.ObjectiveText = _goal;
        input.PromptText = _prompt is null ? _promptText : null;
        if (_status is { } status) (input.Money, input.Stars, input.ClockMinutes) = (status.Money, status.Stars, status.Minutes);
        _model.Update(input, delta, MenuOpen);
        FollowSession();
        var hurt = HudModel.HurtLevel(input.Health);
        _hurt.Visible = hurt > 0 && _view.Visible;
        _hurt.Modulate = new Color(1, 1, 1, (float)Math.Min(1, 0.5 + 0.5 * hurt));
        _view.Refresh();
        ShowGoal(input, delta);
        SaveByItself(delta);
        Explain(delta, input);
        UpdateAids(delta, input);
        _view.Point(_bearing);
        _moment.Advance(delta, !_view.Visible);
        _view.MomentUp = _moment.Showing;
    }

    /// <summary>Gear and revs for the dial, from the speed of the vehicle.</summary>
    /// <summary>Driving, flying or in a game: the small cards of places and milestones wait.</summary>
    public bool Staged { set => _view.Quiet = value; }

    public bool MomentsWait { set => _moment.Busy = value; }

    public void Engine(double speed, double? topSpeed) => _view.Engine(topSpeed is { } top ? HudText.Engine(speed, top) : (-1, 0));

    public void Limit(int kmh, bool over) => _view.Limit(kmh, over);

    /// <summary>The next corner of the route while driving; null when there is none to announce.</summary>
    public void Turn((double Metres, int Way)? turn) => _view.Turn(turn);
    /// <summary>The goal bar says the next corner, so the minimap does not say it again (hud_panel.js mergeGoalBar).</summary>
    public bool ShowsTurn => _view.ShowsTurn;

    public void Area(string name) => _view.Area(name);

    /// <summary>The goal for the compass, seen from where the player is and where the camera looks.</summary>
    public void Target(WorldPos? target, WorldPos from, double cameraYaw)
    {
        _goalAt = target;
        _bearing = target is { } to ? Bearing.To(from.X, from.Y, to.X, to.Y, cameraYaw) : null;
    }

    // where the current step is, for "Volg de route"
    private WorldPos? _goalAt;

    private void SaveByItself(double delta)
    {
        var allowed = _settings.Current.Autosave && _title is null && _dashboard && _systems?.Guest?.Invoke() != true && _systems?.NoAutosave?.Invoke() != true;
        if (_autosave?.Tick(delta, allowed) != true) return;
        var result = _saves!.Auto(_texts[new("ui.save.auto")]);
        if (!result.Ok) _autosave.Failed();
        Say(result.Ok ? "ui.autosaved" : result.Message.Id);
    }

    /// <summary>The autosave of a game that is being closed; nothing on the title screen or as a guest.</summary>
    public SaveResult SaveOnExit()
    {
        if (_saves is null || !_settings.Current.Autosave || _title is not null) return new(true, SaveMenu.Saved);
        // a guest keeps the own game with what the visit brought, never the group's world
        var visiting = _systems?.Guest?.Invoke() == true;
        var own = visiting ? _systems!.GuestSave?.Invoke() : null;
        if (visiting && own is null) return new(true, SaveMenu.Saved);
        var result = _saves.Auto(_texts[new("ui.save.auto")], own);
        if (!result.Ok) GD.PushWarning($"autosave on exit: {result.Message.Id}");
        return result;
    }

    // "Afsluiten" and "Hoofdmenu": not before the game is kept, or the player has been told that it is not
    private void LeaveIfKept(Action leave)
    {
        var saved = SaveOnExit();
        if (_saves is null || _saves.MayLeave(saved)) leave();
        else SayText($"{_texts[saved.Message]} {_texts[new("ui.save.leave_again")]}");
    }

    /// <summary>The own game of a guest, during the visit.</summary>
    public void KeepVisit(System.Text.Json.Nodes.JsonObject state)
    {
        if (_settings.Current.Autosave && _systems?.NoAutosave?.Invoke() != true) KeepOwnGame(state);
    }

    /// <summary>Puts away the player's own game while another one runs.</summary>
    public void KeepOwnGame(System.Text.Json.Nodes.JsonObject state)
    {
        var result = _saves?.Auto(_texts[new("ui.save.auto")], state);
        if (result is { Ok: false } failed) Say(failed.Message.Id);
    }

    // Opening is the game's business (another screen may want the key first); closing and moving are ours.
    public override void _Input(InputEvent happened)
    {
        if (happened is InputEventMouseMotion or InputEventKey { Echo: true }) return;
        var input = GameInput.Shared;
        // typing a name is not navigating
        var typing = GetViewport().GuiGetFocusOwner() is LineEdit;

        if (_sheet is not null)
        {
            if (input.Pressed(happened, "pause") || input.Pressed(happened, "menu_cancel") || happened is InputEventKey { Pressed: true, PhysicalKeycode: Key.Backspace }) CloseSheet();
            else return;
        }
        else if (_menuModel.IsOpen)
        {
            if (typing && happened is InputEventKey && !input.Pressed(happened, "pause")) return;
            if (input.Pressed(happened, "pause")) SetMenu(false);
            else if (typing) return;
            else
            {
                if (input.Pressed(happened, "menu_prev")) _menuModel.StepTab(-1);
                else if (input.Pressed(happened, "menu_next")) _menuModel.StepTab(1);
                // on the map the triggers zoom
                else if (_menuModel.Part.Id != "kaart" && input.Pressed(happened, "menu_part_prev")) _menuModel.StepPart(-1);
                else if (_menuModel.Part.Id != "kaart" && input.Pressed(happened, "menu_part_next")) _menuModel.StepPart(1);
                else if (input.Pressed(happened, "menu_cancel") || happened is InputEventKey { Pressed: true, PhysicalKeycode: Key.Backspace }) { if (!_menu.Asking) _menuModel.Back(); }
                else return;
                MenuChanged();
            }
        }
        else if (_closeSheet is { } close && (input.Pressed(happened, "menu_cancel") || input.Pressed(happened, "pause"))) close();
        else if (_title is null && _model.Invite is not null && (input.Pressed(happened, "activity_yes") || input.Pressed(happened, "activity_no")))
        {
            if (_model.Answer(input.Pressed(happened, "activity_yes")) is { } answer) CommandIssued?.Invoke(answer);
        }
        else if (_settings.Current.ReadingTime == ReadingTime.NoTimer && (_lessons.Current ?? _hints.Current) is not null
            && input.Pressed(happened, "menu_accept"))
        {
            _lessons.Clear();
            _hints.Clear();
        }
        else return;
        GetViewport().SetInputAsHandled();
    }
}
