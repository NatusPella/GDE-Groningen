using Gde.Atlas;
using Gde.Core;
using Gde.Countryside;
using Gde.Economy;
using Gde.Net;
using Gde.Places;
using Gde.Police;
using Gde.Saving;
using Gde.Story;
using Gde.Transit;
using Gde.Vehicles;

namespace Gde.Game;

/// <summary>What happens after a tick.</summary>
public partial class Main
{
    private static readonly WorldPos GroteMarkt = new(213.81, 9.9);

    private void AfterTick()
    {
        if (MyVehicle is not null) (_previousX, _previousY, _previousHeading) = (_x, _y, _heading);
        FillActors();
        foreach (var happened in _session.Simulation.LastEvents)
        {
            if (happened is VehicleImpact hit && hit.Strength > 0.35 && _session.Vehicles.Find(hit.Vehicle)?.Driver == Me)
                _session.Simulation.Publish(new CrimeCommitted(Me, CrimeKind.Collision, hit.Where));
            Handle(happened);
        }
    }

    private void Handle(IEvent happened)
    {
        _combat?.Handle(happened);
        _activities?.Handle(happened);
        _interiors?.Handle(happened);
        _sideJobs?.Handle(happened);
        _craft?.Handle(happened);
        _audio?.Handle(happened);
        _notices?.Observe(happened);
        switch (happened)
        {
            case PoliceNotice notice when notice.Player == Me:
                _hud?.Say(notice.Text.Id);
                break;
            case SceneCued cued when cued.Player == Me && _noFilms:
                Send(new SceneFinished(Me, cued.Scene));
                break;
            case SceneCued cued when cued.Player == Me && _director is not null:
                if (_session.StoryContent.Scene(cued.Scene) is not { } scene) break;
                // the end of the story is staged on the Grote Markt, wherever the player was when it came
                if (cued.Scene is "E1" or "E3" or "h16-oudwoude.2" && Focus.DistanceTo(GroteMarkt) > 50) Relocate(GroteMarkt);
                _director.Cue(scene);
                break;
            case StoryMessage message when message.Player == Me:
                _hud?.Say(message.Text.Id);
                break;
            case StoryNotice notice when notice.Player == Me:
                _hud?.Say(notice.Text.Id);
                break;
            case StepCompleted done when done.Player == Me:
                _hud?.Say("ui.step_done");
                break;
            case Travelled travelled when travelled.Player == Me:
                Relocate(travelled.To);
                break;
            case TravelRefused refused when refused.Player == Me:
                _hud?.Say(refused.Reason.Id);
                break;
            case VoteOpened opened when opened.Proposer != Me && opened.Kind == VoteKind.Group:
                _vote = opened.Vote;
                _hud?.Say("ui.vote");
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
            case CountrysideNotice notice when notice.Player == Me:
                _hud?.Say(notice.Text.Id);
                break;
            case AreaEntered { Level: AreaLevel.Neighbourhood, Area: { } area } entered when entered.Player == Me:
                if (_session.PlaceCatalog.Area(area) is { } named) _hud?.SayText(T(named.Name.Id));
                break;
            case ItemBought bought when bought.Player == Me && (_shop?.Open ?? false):
                _hud?.SayText(string.Format(T("ui.shop.bought"), T(_session.Economy.Catalog.Items.TryGetValue(bought.Item, out var item) ? item.Name : bought.Item)));
                break;
            case GameImported imported when imported.Player == Me:
                _hud?.Say("ui.imported");
                break;
            case GameImportFailed failed when failed.Player == Me:
                _hud?.Say(failed.Reason.Id);
                break;
        }
    }
}
