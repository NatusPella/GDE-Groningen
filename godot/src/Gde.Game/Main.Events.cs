using Gde.Activities;
using Gde.Atlas;
using Gde.Combat;
using Gde.Core;
using Gde.Game.Multiplayer;
using Gde.Countryside;
using Gde.Economy;
using Gde.Net;
using Gde.Places;
using Gde.Police;
using Gde.Saving;
using Gde.Story;
using Gde.Transit;
using Gde.Ui;
using Gde.Vehicles;

namespace Gde.Game;

/// <summary>What happens after a tick.</summary>
public partial class Main
{
    private static readonly WorldPos GroteMarkt = new(213.81, 9.9);

    private void AfterTick()
    {
        WakeInside();
        if (MyVehicle is { } driven)
        {
            TickOwn(driven);
        }
        if (Carried && _session.Simulation.Find(Me) is { } carried) TickCarried(carried.Position);
        TickRides();
        TickTruth();
        CameraScene();
        FillActors();
        _counter?.OnEvents(_session.Simulation.LastEvents);
        foreach (var happened in _session.Simulation.LastEvents)
        {
            if (happened is VehicleImpact hit && hit.Strength > 0.35 && _session.Vehicles.Find(hit.Vehicle)?.Driver == Me)
                _session.Simulation.Publish(new CrimeCommitted(Me, CrimeKind.Collision, hit.Where));
            Handle(happened);
        }
    }

    // what a mission still asks for, and where to get it (missiongates.js): the nearest bike shop goes on the map
    private void PointToRequirement(string notice)
    {
        if (notice != "story.requires.owns.bike") return;
        var sites = _session.PlaceCatalog.Sites;
        Site? best = null;
        var nearest = double.MaxValue;
        for (var i = 0; i < sites.Count; i++)
            if (sites[i] is { Kind: SiteKind.Shop, Sub: "fietsen" } shop && Focus.DistanceTo(new WorldPos(shop.X, shop.Y)) is var far && far < nearest)
                (best, nearest) = (shop, far);
        if (best is null) return;
        Send(new Gde.Atlas.SetWaypoint(Me, best.X, best.Y));
        _hud?.Say("story.requires.marked");
    }

    // an old game was taken over: the moments already heard, and back indoors when it was saved there
    private void WelcomeImported()
    {
        if (_session.Imported.Get(Me) is not { } game) return;
        _audio?.HearDays(game.Unmodelled["dagen"]);
        // only when the import just put this player at the door
        if (game.Unmodelled["thuis"]?["binnen"] is System.Text.Json.Nodes.JsonValue v && v.TryGetValue(out bool inside) && inside
            && _session.Simulation.Find(Me) is { } who && who.Position.DistanceTo(new WorldPos(HomeStart.DoorX, HomeStart.DoorY)) < 1)
            _room?.Show(Me);
    }

    // out of the waiting room everybody sees the opening; a guest whose screens were built after it was cued gets it here
    private void PlayOpening()
    {
        if (_director is not { Playing: false } || _session.Story.IsDone(Me, "M00")) return;
        var opening = _session.StoryContent.Steps.FirstOrDefault(s => s.Id == "M00");
        foreach (var scene in opening?.Stages.SelectMany(s => s.Scenes) ?? [])
            Handle(new SceneCued(Me, scene));
    }

    // who joins a story that is already past its opening gets the creator and the goal, not the four films
    private bool JoinedLate(string scene) =>
        Guest && _session.StoryContent.Steps.FirstOrDefault(s => s.Id == "M00")?.Stages.Any(s => s.Scenes.Contains(scene)) == true
        && OpeningCreators.JoinsLate(_session.Simulation.Players.Where(p => p.Id != Me && p.Connected).Select(p => _session.Story.IsDone(p.Id, "M00")));

    // what a late joiner missed, told once, when no creator, menu or film is in the way for a while
    private bool _recapDue;
    private double _recapCalm;
    private const double RecapAfter = 6;

    private void RecapTick(double seconds)
    {
        if (!_recapDue || _hud is null) return;
        _recapCalm = _hud.MenuOpen || (_director?.Playing ?? false) || _loading is not null ? 0 : _recapCalm + seconds;
        if (_recapCalm < RecapAfter) return;
        _recapDue = false;
        _hud.Say("story.ui.recap");
    }

    private void Handle(IEvent happened)
    {
        if (!HoldMail(happened)) Present(happened);
    }

    // a scene of a talk stage: lines in the middle of an action keep the player in the game
    private bool IsTalk(string scene) => !scene.StartsWith("h1x", StringComparison.Ordinal)
        && _session.StoryContent.Steps.Any(s => s.Stages.Any(t => t.Kind == StageKind.Scene && t.Scenes.Contains(scene)));

    private void Present(IEvent happened)
    {
        _combat?.Handle(happened);
        LookoutHappened(happened);
        if (happened is Gde.Activities.HighPlaceReached high && high.Player == Me) _session.Map.RememberHighPlace(Me, high.X, high.Y);
        _people.Hear(happened);
        _remote?.Hear(happened);
        _cityView?.Handle(happened, Focus);
        _activities?.Handle(happened);
        _arena?.Handle(happened);
        _interiors?.Handle(happened);
        _sideJobs?.Handle(happened);
        _craft?.Handle(happened);
        _kade?.Handle(happened);
        _transport?.Handle(happened);
        _stunt?.Handle(happened);
        RevealOn(happened);
        LookOn(happened);
        if (happened is ActivityStarted started && started.Player == Me) _explain?.Explain("m-" + started.Activity);
        _audio?.Handle(happened);
        ReportPlay(happened);
        if (happened is GameImported taken && taken.Player == Me)
        {
            WelcomeImported();
            // an old story: say once that a new game shows the new one best (legacysave.js)
            if (_session.Imported.Get(Me)?.Progress.StepsDone.Count > 0) _hud?.Say("story.legacy.card");
        }
        // an achievement has its big moment: not a message about it as well
        if (_hud is null || happened is not Gde.Progress.AchievementUnlocked) _notices?.Observe(happened);
        Interruption(happened);
        _explore?.Handle(happened);
        Rumble(happened);
        HandleStreet(happened);
        HandleMoves(happened);
        TyreEvent(happened);
        StoryEvent(happened);
        HandlePolice(happened);
        LifeEvent(happened);
        KleinEvent(happened);
        NudgeEvent(happened);
        HandleFolk(happened);
        NewsEvent(happened);
        Announce(happened);
        // side jobs ask for themselves
        if (happened is not Gde.Economy.JobInvited) _hud?.Observe(happened);
        switch (happened)
        {
            case Gde.Interiors.BuildingEntered entered when entered.Player == Me:
                if (_session.Business.Premises.Find(Me, entered.Building) is not null) _hud?.Say("businessui.building.yours");
                else if (OtherOwnerOf(entered.Building) is { } owner)
                    _hud?.SayText(string.Format(Translate(new TextKey("businessui.building.theirs")), owner));
                break;
            case GateRefused refused when refused.Player == Me:
                _hud?.Say(refused.Why.Id);
                break;
            case Gde.Vehicles.PlayerPlunged plunged when plunged.Player == Me:
                _hud?.Say(plunged.Small ? "vehicle.msg.plunge_bike" : "vehicle.msg.plunge");
                break;
            case Gde.CityLife.Recognised known when known.Player == Me:
                _hud?.SayText($"{T("echo.passer")}: {T(known.Line.Id).Replace("{naam}", _session.Story.IsTessa(Me) ? "Tessa" : "Tammo")}");
                break;
            case Gde.CityLife.EchoNews news when news.Player == Me:
                _audio?.Bulletin(news.Line);
                break;
            case LineShiftStarted shift:
                _session.Buses?.Hide(shift.Bus);
                if (shift.Player != Me) break;
                Send(new EnterVehicle(Me, shift.Vehicle));
                Send(new SetWaypoint(Me, shift.First.X, shift.First.Y));
                _hud?.SayText(string.Format(T("transit.shift.started"), shift.Stops));
                break;
            case LineShiftStop stop when stop.Player == Me:
                Send(new SetWaypoint(Me, stop.Next.X, stop.Next.Y));
                var said = string.Format(T("transit.shift.halt"), stop.Done, stop.Of, T("transit.shift.verdict." + (int)stop.Verdict));
                _hud?.SayText(stop.Boarding > 0 ? $"{said} {string.Format(T("transit.shift.boarding"), stop.Boarding)}" : said);
                break;
            case LineShiftEnded ended:
                _session.Buses?.Show(ended.Bus);
                if (ended.Player != Me) break;
                Send(new ClearWaypoint(Me));
                _hud?.SayText(string.Format(T(ended.Completed ? "transit.shift.done" : "transit.shift.broken"), ended.Done, ended.OnTime));
                if (ended.Done > 0) _hud?.SayText(string.Format(T("transit.shift.average"), ended.Average.ToString("0.0", Gde.Core.DutchCulture.Culture)));
                // the same medals as the duty on the water (game/js/simdienst.js)
                if (ended.Completed && Gde.Kade.KadeSystem.Medal(Gde.Kade.KadeSystem.Points(ended.Done, ended.Done, ended.OnTime, 0, 1)) is > 0 and var medal)
                    _hud?.SayText(string.Format(T("transit.shift.medal"), T("transit.medal." + medal)));
                break;
            case GameStarted:
                PlayOpening();
                break;
            case SceneCued cued when cued.Player == Me && (_noFilms || JoinedLate(cued.Scene)):
                if (JoinedLate(cued.Scene)) _recapDue = true;
                Send(new SceneFinished(Me, cued.Scene));
                break;
            // the first talk in the flat is played there, by the two who stand in it
            case SceneCued cued when cued.Player == Me && cued.Scene == Gde.Rooms.FlatStaging.Scene && _room is { CanStage: true }
                && _session.StoryContent.Scene(cued.Scene) is { } talk && _room.Stage(talk):
                break;
            case SceneCued cued when cued.Player == Me && _director is not null:
                if (_session.StoryContent.Scene(cued.Scene) is not { } scene) break;
                // the end of the story is staged on the Grote Markt, wherever the player was when it came
                if (cued.Scene is "E1" or "E3" or "h16-oudwoude.2" && Focus.DistanceTo(GroteMarkt) > 50) Relocate(GroteMarkt);
                // on foot a talk is played out in picture; under way it stays in the bar
                if (!_driving && !Carried && !(_craft?.Active ?? false) && IsTalk(scene.Id)) _director.Stage(scene, Gde.Game.Story.StoryStage.Woman);
                else _director.Cue(scene);
                break;
            case GearRefused gear when gear.Player == Me:
                _hud?.Say("vehicle.msg.gear_refused");
                break;
            case CheatDone done when done.Player == Me:
                _hud?.Say(done.Text.Id);
                break;
            case StoryMessage message when message.Player == Me && Guest:
                _session.SideFollowUps.Heard(message);
                break;
            case StoryNotice notice when notice.Player == Me:
                _hud?.Say(notice.Text.Id);
                PointToRequirement(notice.Text.Id);
                break;
            case Travelled travelled when travelled.Player == Me:
                Relocate(travelled.To);
                _wakeInside = true;
                break;
            case Gde.Activities.ActivityRestarted again when again.Player == Me && MyVehicle is null:
                Relocate(again.At);
                break;
            // whoever runs the session reloads through the screens (Hud.GroupLoaded); a guest only moves over
            case GroupGameLoaded loaded when loaded.Player == Me && Guest:
                ForgetLastGame();
                _nav?.AfterLoad();
                _combat?.Reset();
                Relocate(loaded.At, leave: !loaded.Seated);
                _hud?.Say("ui.loaded");
                break;
            case JourneyEnded ended when ended.Player == Me:
                Relocate(ended.To);
                break;
            case TravelRefused refused when refused.Player == Me:
                _hud?.Say(refused.Reason.Id);
                break;
            case VoteOpened opened when opened.Proposer != Me && opened.Kind == VoteKind.Group:
                // the VotePanel asks; here only the outcome is remembered
                _vote = opened.Vote;
                break;
            case VoteResolved resolved when resolved.Vote == _vote:
                _vote = null;
                _hud?.Say(resolved.Outcome == VoteOutcome.Yes ? "ui.vote.done_yes" : "ui.vote.done_no");
                break;
            case VoteRefused refused when refused.Player == Me:
                _hud?.Say(refused.Reason.Id);
                break;
            case TransitRefused refused when refused.Player == Me:
                _hud?.Say(refused.Reason.Id);
                break;
            case Gde.Economy.FreightChainNotice chain when chain.Player == Me:
                _hud?.Say(chain.Text.Id);
                break;
            case CountrysideNotice notice when notice.Player == Me:
                _hud?.Say(notice.Text.Id);
                break;
        }
    }

    private const double ArrestSeconds = 6.4;
    private double _arrestLeft;
    private bool _asking, _worldHeld;

    // what takes the screen: the big moments wait for it
    // whose building it is, when it is not yours: everybody in the game sees the same
    private string? OtherOwnerOf(long building)
    {
        foreach (var player in _session.Simulation.Players)
            if (player.Id != Me && _session.Business.Premises.Find(player.Id, building) is not null) return player.Name;
        return null;
    }

    private void Interruption(IEvent happened)
    {
        switch (happened)
        {
            case PlayerArrested arrest when arrest.Player == Me: _arrestLeft = ArrestSeconds; break;
            case VoteOpened { Kind: VoteKind.Group }: _asking = true; break;
            case VoteResolved: _asking = false; break;
            // the world waits for somebody: nothing of this screen goes out meanwhile
            case WorldHeld held: _worldHeld = held.Held; break;
        }
    }

    // the pad answers to what happens to this player (haptics.json)
    private void Rumble(IEvent happened)
    {
        switch (happened)
        {
            case VehicleImpact hit when _session.Vehicles.Find(hit.Vehicle)?.Driver == Me: _input.Shake("impact", hit.Strength); break;
            case VehicleEntered e when e.Player == Me: _input.Shake("enter"); break;
            case VehicleExited e when e.Player == Me: _input.Shake("enter"); break;
            // a grip is felt, not only read
            case Gde.Police.PoliceNotice n when n.Player == Me && (n.Text == Gde.Police.PoliceText.Grabbed || n.Text == Gde.Police.PoliceText.BoxedIn):
                _input.Shake("hurt", 0.4);
                break;
            case MoneyChanged { Delta: > 0 } m when m.Player == Me: _input.Shake("money", m.Delta / 500.0); break;
            case PlayerHurt h when h.Player == Me: _input.Shake("hurt", h.Amount / 50); break;
            case WeaponFired w when w.Player == Me: _input.Shake("shot"); break;
            case MeleeSwung w when w.Player == Me: _input.Shake("melee"); break;
            case Explosion x when x.Where.DistanceTo(Focus) < 30: _input.Shake("impact", 1 - x.Where.DistanceTo(Focus) / 30); break;
            case StepCompleted s when s.Player == Me: _input.Shake("pass"); break;
            case MissionFailed f when f.Player == Me: _input.Shake("fail"); break;
            case ActivityFinished { Medal: > 0 } a when a.Player == Me: _input.Shake("pass"); break;
            case ActivityCue { Cue: "bite" } c when c.Player == Me: _input.Shake("bite"); break;
        }
    }

    // rough ground under the wheels and the heartbeat of a chase
    private void Tremble(double delta)
    {
        if (Guest) return;
        _input.Heartbeat(_session.Police.Status(Me).Stars, delta);
        if (!_driving || _craft?.Craft is not null || Math.Abs(_speed) < 3) return;
        if (_session.World.Terrain!.SurfaceAt(_x, _y) == Gde.Vehicles.Surface.Road) return;
        var k = Math.Min(1, Math.Abs(_speed) / 20);
        _input.Rough(0.18 * k, 0.12 * k);
    }
}
