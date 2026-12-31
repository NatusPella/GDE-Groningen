using Gde.Core;
using Gde.Game.Multiplayer;
using Gde.Game.Wardrobe;
using Gde.Story;
using Gde.Ui;
using Gde.Wardrobe;

namespace Gde.Game;

/// <summary>
/// The creator for somebody who joins and never made their character: on their own screen, after the films, to be
/// skipped, without any right of the host. What they choose goes to the game as their own commands.
/// </summary>
public partial class Main
{
    private readonly JoinerGate _joiner = new();
    // whether the own game had got anywhere, looked up before the shared save takes its place here
    private bool _ownHistory;
    private bool _wasGuest;

    private void JoinerCreatorTick(double delta)
    {
        if (_hud is null) return;
        _hud.IsActivity ??= step => _session.StoryContent.Steps.Any(s => s.Id == step && s.Kind == StepKind.Activity);
        if (!_guestEntered) _ownHistory = HasHistory();
        // left a session with the creator still up
        if (!Guest && _wasGuest) _hud.CloseOwnCreator();
        _wasGuest = Guest;
        var moment = new JoinerMoment(Guest,
            Busy: !_guestEntered || _hud.MenuOpen || _loading is not null || _asking || _driving || (_lan?.InLobby ?? false)
                || (_director?.Playing ?? false) || (_sheet?.Visible ?? false) || (_nav?.Capturing ?? false) || (_counter?.IsOpen ?? false),
            Created: Guest && (_session.Wardrobe.Created(Me, Hero.Tammo) || _session.Wardrobe.Created(Me, Hero.Anita)),
            History: Guest && (_ownHistory || HasHistory()));
        if (!_joiner.Due(moment, SeatHoldsOwnGame, delta)) return;

        var playing = _session.Wardrobe.HeroOf(Me);
        var creator = new Creator(_session.Wardrobe.Catalog) { Hero = playing };
        var player = Me;
        var screen = new CreatorScreen(creator, _texts) { CanGoBack = false };
        // left as they are is an answer too: whoever comes back is not asked again
        void Answered(IReadOnlyList<ICommand> commands)
        {
            foreach (var command in commands) Send(command);
            if (!commands.OfType<CreateCharacterCommand>().Any(c => c.Hero == playing))
                Send(new CreateCharacterCommand(player, playing, new Dictionary<string, string>()));
        }
        screen.Skipped += () => Answered([]);
        _hud.ShowOwnCreator(screen, () => Answered([.. creator.Commands(player, playing)]));
    }

    // anything past the opening, or clothes that were bought: then the creator has had its time
    private bool HasHistory() => _session.Wardrobe.Bought(Me) > 0
        || _session.StoryContent.Steps.Any(s => s.Id != HudModel.OpeningStep && _session.Story.IsDone(Me, s.Id));

    // the shared save says whose seat was filled; written out whole, so only looked at once everything else is ready
    private bool SeatHoldsOwnGame() =>
        _session.Simulation.Save()["systems"]?["multiplayer." + "rules"]?[HostRules.Brought] is System.Text.Json.Nodes.JsonArray seats
        && seats.Any(id => id!.GetValue<int>() == Me.Value);
}
