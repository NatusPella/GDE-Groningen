using Gde.Core;
using Gde.Saving;

namespace Gde.Game;

public sealed partial class GameSession
{
    /// <summary>What one system asks of another and neither can do itself.</summary>
    private sealed class Glue(GameSession session) : ISystem
    {
        public string Key => "game.glue";

        public void Tick(SimContext context) { }

        public void On(IEvent happened, SimContext context)
        {
            // an old game brings its clothes and looks along; progress reads the import by itself
            if (happened is GameImported imported && session.Imported.Get(imported.Player) is { } game)
                session.Wardrobe.ImportJavaScript(imported.Player, game.Unmodelled["kleding"], game.Unmodelled["uiterlijk"]);
        }
    }
}
