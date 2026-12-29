using Gde.Game.Ui;
using Gde.Ui;
using Godot;

namespace Gde.Game.Map;

/// <summary>The key to the signs, in the order of their rank: what matters most on top, with the zoom it shows at.</summary>
public partial class MapScreen
{
    private PanelContainer _legend = null!;

    private static readonly (string Key, string[] Signs)[] Legend =
    [
        ("goal", ["doel", "bestemming"]),
        ("people", ["medespeler", "home", "missie"]),
        ("work", ["bijbaan", "padel", "car", "trein"]),
        ("services", ["shops", "horeca", "zorg", "brandstof"]),
        ("minor", ["halte", "parkeren", "uitkijkpunt", "flitspaal"]),
    ];

    private void BuildLegend()
    {
        var column = UiTheme.Column(3);
        foreach (var (key, signs) in Legend)
        {
            column.AddChild(UiTheme.Label(T($"map.legend.{key}"), 24, true));
            var row = UiTheme.Row(6);
            foreach (var sign in signs)
            {
                var cell = UiTheme.Column(0);
                cell.CustomMinimumSize = new Vector2(122, 0);
                cell.AddChild(Sample(sign, 62));
                var name = UiTheme.Label(T($"map.legend.sign.{sign}"), 20);
                name.HorizontalAlignment = HorizontalAlignment.Center;
                cell.AddChild(name);
                row.AddChild(cell);
            }
            column.AddChild(row);
        }
        _legend = Plate(column, 12);
        _legend.Visible = false;
    }

    /// <summary>A sign as it looks on the map, in a box of its own.</summary>
    private static Control Sample(string sign, float high, float grow = 1)
    {
        var box = new Control { CustomMinimumSize = new Vector2(high, high), MouseFilter = MouseFilterEnum.Ignore, SizeFlagsHorizontal = SizeFlags.ShrinkCenter };
        box.Draw += () =>
        {
            var middle = box.Size / 2;
            var scale = high / 110 * grow;
            switch (sign)
            {
                case "doel": MapIcons.Objective(box, middle, MapRanks.Size(MapRank.Goal) * scale * 0.95f); break;
                case "bestemming": MapIcons.Waypoint(box, middle + new Vector2(0, high * 0.32f), MapRanks.Size(MapRank.Goal) * scale * 0.8f); break;
                case "medespeler": MapIcons.Teammate(box, middle, new Gde.Core.PlayerId(2), "S", MapStyle.OtherSeat(new Gde.Core.PlayerId(2)), 44 * scale * 1.2f); break;
                default:
                    var layer = sign == "missie" ? "klussen" : sign;
                    var rank = MapRanks.Of(layer, sign == "missie" ? PinTone.Ready : PinTone.Plain);
                    // the small ones stay readable in the key
                    MapIcons.Draw(box, middle, layer, Math.Max(26, MapRanks.Size(rank) * scale));
                    break;
            }
        };
        return box;
    }

    /// <summary>Shows or hides the key.</summary>
    public void ToggleLegend()
    {
        CloseSearch();
        CloseFlyout();
        HideBar();
        _legend.Visible = !_legend.Visible;
        Arrange();
    }
}
