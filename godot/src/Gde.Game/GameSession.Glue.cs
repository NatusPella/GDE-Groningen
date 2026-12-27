using Gde.Core;

namespace Gde.Game;

public sealed partial class GameSession
{
    /// <summary>What one system asks of another and neither can do itself.</summary>
    private sealed class Glue(GameSession session) : ISystem
    {
        public string Key => "game.glue";

        private bool _fair;

        public void Tick(SimContext context)
        {
            if (context.Tick % 60 != 0) return;
            // the snack wagon sells more while the fair is on
            var open = false;
            var events = session.Services.Catalog.Events;
            for (var i = 0; i < events.Count; i++)
                open |= events[i].Kind.Sound == "kermis" && Gde.Services.AgendaRules.IsActive(events[i], session.Clock.Day, session.Clock.Hour);
            if (open == _fair) return;
            _fair = open;
            context.Publish(new Gde.Business.FairChanged(open));
        }
    }
}
