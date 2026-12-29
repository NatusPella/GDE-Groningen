using Gde.Core;
using Gde.Game.Feedback;
using Gde.Story;

namespace Gde.Game;

/// <summary>
/// Feedback/Nudges on this screen, and the phrase of a region the first time somebody gets there
/// (streekfrasen.js). All of it is for the local player: a guest gets his own, nothing is sent.
/// </summary>
public partial class Main
{
    private const double NudgeSlow = 3;

    private Nudges _nudges = new();
    private readonly Bridges _bridges = new();
    private double _nudgeWait;
    private Driving.EnterMarker? _enterMarker;
    private Driving.TiredEdge? _tiredEdge;

    private void NudgeEvent(IEvent happened)
    {
        if (_hud is null) return;
        _nudges.Me = Me;
        if (happened is StepCompleted step && step.Player == Me) _bridges.Completed(step.Step);
        if (happened is StepCompleted done && done.Player == Me && Nudges.Milestone(done.Step) is { } van) _hud.SayText(T(van.Id));
        else if (_nudges.FarmRule(happened, _session.Story.IsTessa(Me)) is { } rule) FirstTime(rule);
    }

    private void NudgeFrame(double delta)
    {
        if (_hud is null) return;
        var me = Me;
        MarkVehicle(delta);
        if (_tiredEdge is null) AddChild(_tiredEdge = new Driving.TiredEdge());
        var lorry = _driving && MyVehicle?.Spec.Family == Gde.Vehicles.VehicleFamily.Truck;
        _tiredEdge.Show(lorry ? _session.Freight.Career(me).Tacho.Fatigue : 0, delta);
        var mission = _session.Story.MissionOf(me);
        var work = _sideJobs?.Controller;
        var shift = work is { Working: true } ? work.View.TimeLeft ?? work.View.ShiftLeft : null;
        var warn = _nudges.TimeWarning(mission is { } m && double.IsFinite(m.TimeLeft) && m.Step.TimeLimit > 0 ? m.TimeLeft : shift);
        if (warn > 0) _hud.Say(warn <= 10 ? "nudges.warn10" : "nudges.warn30");

        // only the goal of the story: a mission that runs, a shift, a film or a menu is being busy
        var step = _session.Story.CurrentStep(me);
        var busy = mission is not null || work is { Working: true } || (_director?.Playing ?? false) || _hud.MenuOpen;
        var due = _nudges.Remind(step?.Id, busy, delta);
        if (due >= 0 && step is not null)
        {
            var reminder = string.Format(T($"nudges.remind.{due}"), T(step.Title));
            if (StoryGoal().Goal is { } goal)
            {
                var way = Gde.Ui.Bearing.To(Focus.X, Focus.Y, goal.X, goal.Y, 0);
                if (way.Metres > Gde.Ui.Bearing.Near)
                    reminder += " " + string.Format(T("nudges.where"), Gde.Game.Feedback.Nudges.Distance(way.Metres), T($"nudges.wind.{way.Wind}"));
            }
            _hud.SayText(reminder);
        }

        var talking = busy || _dialogue.Playing || _session.Police.Status(me).Stars > 0;
        if (_bridges.Take(talking, delta) is { } id && _session.StoryContent.Scene(id) is { } scene) _dialogue.Cue(scene);

        if ((_nudgeWait -= delta) > 0 || busy) return;
        _nudgeWait = NudgeSlow;
        var streek = _session.StreekOf(Focus.X, Focus.Y);
        if (streek != "overig") FirstTime("streek-" + streek);
        if (!_session.Story.IsTessa(me)) return;
        var business = _session.Business;
        if (_session.Economy.Property.ParcelsOf(me).Any(p => business.Herds.Find(me, p) is not null)) FirstTime("tessa-vee");
        else if (business.Premises.Owned(me).Any(p => p.Staff.Count > 0)) FirstTime("tessa-personeel");
        else if (_session.Economy.Property.LeasePerDay(me) > 0) FirstTime("tessa-pacht");
    }

    // the brackets round the vehicle that the enter key would take
    private void MarkVehicle(double delta)
    {
        if (_enterMarker is null) AddChild(_enterMarker = new Driving.EnterMarker());
        if (_driving || (_director?.Filming ?? false) || _photo.Active || NearVehicle is not { } v) _enterMarker.Visible = false;
        else _enterMarker.Show(new Godot.Vector3((float)(v.X - _originX), (float)v.Z, (float)(v.Y - _originY)), v.Heading, v.Spec.Length, v.Spec.Width, delta);
    }
}
