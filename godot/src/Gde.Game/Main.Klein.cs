using Gde.Core;
using Gde.Economy;
using Gde.Game.Feedback;
using Gde.Game.Menu;
using Gde.Game.Ui;
using Gde.Wardrobe;

namespace Gde.Game;

/// <summary>
/// The small things that came over later: streken on this screen, first times, the career card, the help page and the
/// summer programme.
/// </summary>
public partial class Main
{
    private CareerCardPages _careerCard = null!;
    private HelpPages _helpPages = null!;
    private PlaylistPages _playlistPages = null!;
    private CheatPages _cheatPages = null!;
    private readonly Queue<string> _careerCards = new();

    private void SetupKlein(Hud hud)
    {
        var me = Me;
        var session = _session;
        _helpPages = new HelpPages(Translate) { Me = me };
        _cheatPages = new CheatPages(session.Cheating, session.Economy.Catalog, session.Economy.Garage, Translate) { Me = me };
        _playlistPages = new PlaylistPages(session.Playlists, session.Progress.IsUnlocked,
            id => session.ProgressCatalog.Find(id) is { } a ? T(a.Title) : null, Translate) { Me = me };
        hud.AddMenu("help.title", () => Open(_helpPages));
        hud.AddMenu("playlist.title", () => Open(_playlistPages));
        _careerCard = new CareerCardPages(session.Economy.Catalog, session.Economy.Choices, Translate, () => _sheet?.Close()) { Me = me };
        _careerCards.Clear();
        _dialogue.Restyle = text => session.Cheating.IsOn(me, Cheats.Dialect) ? CheatList.Grunnify(text) : text;
    }

    private void KleinEvent(IEvent happened)
    {
        switch (happened)
        {
            case CheatChanged changed when Guest:
                _session.Cheating.Mirror(changed);
                break;
            case CareerChoiceOffered offered when offered.Player == Me:
                _careerCards.Enqueue(offered.Choice);
                break;
            case ItemBought e when e.Player == Me: FirstTime(FirstTimes.Purchase); break;
            case ClothesBought e when e.Player == Me: FirstTime(FirstTimes.Purchase); break;
        }
    }

    private void KleinFrame()
    {
        _stance.GravityFactor = _session.Cheating.Active(Me, Cheats.Gravity) ? 0.35 : 1;
        // the card waits for films, other screens and the menu
        if (_careerCards.Count == 0 || (_director?.Playing ?? false) || (_sheet?.Visible ?? false) || (_hud?.MenuOpen ?? true)) return;
        _careerCard.Choice = _careerCards.Dequeue();
        if (_session.Economy.Choices.Open(Me).Any(c => c.Id == _careerCard.Choice)) Open(_careerCard);
    }

    private void FirstTime(string id)
    {
        if (_hud is null || !_hud.Settings.Lessons || !FirstTimes.Take(id, _hud.Settings.SeenLessons, out var seen)) return;
        _hud.Change(s => s with { SeenLessons = seen });
        _hud.Say(FirstTimes.TextId(id));
    }
}
