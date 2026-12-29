using Gde.Core;
using Gde.Story;
using Godot;

namespace Gde.Game.Story;

/// <summary>
/// The side stories in the world of one player: a marker where one can be started, and what a passer-by says near the
/// place of a finished one.
/// </summary>
public partial class SideStoriesView : Node3D
{
    private const double Seen = 250, Heard = 30;
    private const int Markers = 6;

    private readonly GameSession _session = null!;
    private readonly PlayerId _me;
    private readonly SideStories _sides = null!;
    private readonly List<MeshInstance3D> _markers = [];
    private string _near = "";
    private int _bark;

    public SideStoriesView() => throw new NotSupportedException();

    public SideStoriesView(GameSession session, PlayerId me) => (_session, _me, _sides) = (session, me, session.StoryWorld.Sides);

    public override void _Ready()
    {
        var mesh = new SphereMesh { Radius = 0.45f, Height = 0.9f, RadialSegments = 8, Rings = 4 };
        var material = new StandardMaterial3D { AlbedoColor = new Color(0.25f, 0.8f, 1), ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded };
        for (var i = 0; i < Markers; i++)
        {
            var marker = new MeshInstance3D { Mesh = mesh, MaterialOverride = material, Visible = false };
            AddChild(marker);
            _markers.Add(marker);
        }
    }

    /// <summary>Moves the markers; returns a line to say when the player just came near a finished story.</summary>
    public TextKey? Update(WorldPos at, double originX, double originY)
    {
        var used = 0;
        // a guest hears no tick of its own, so the screen looks too
        _session.SideSightings.Look(_me, at);
        var near = "";
        TextKey? said = null;
        var content = _session.StoryContent;
        var free = _session.Story.MissionOf(_me) is null;
        foreach (var side in _sides.All)
        {
            if (content.IndexOf(side.Id) is var i && i < 0 || content.Steps[i].Start is not { } start) continue;
            double dx = start.X - at.X, dy = start.Y - at.Y, d = dx * dx + dy * dy;
            if (d > Seen * Seen) continue;
            if (_session.Story.IsDone(_me, side.Id))
            {
                if (d > Heard * Heard || side.Barks.Length == 0) continue;
                near = side.Id;
                if (_near != side.Id) said = new TextKey(side.Barks[_bark++ % side.Barks.Length]);
            }
            else if (free && used < _markers.Count)
            {
                var marker = _markers[used++];
                marker.Visible = true;
                marker.Position = new Vector3((float)(start.X - originX),
                    (float)_session.World.Terrain!.TerrainHeight(start.X, start.Y) + 3, (float)(start.Y - originY));
            }
        }
        for (var i = used; i < _markers.Count; i++) _markers[i].Visible = false;
        _near = near;
        return said;
    }

    /// <summary>The known, unfinished stories on the map, the follow-up of a finished one among them.</summary>
    public void CopyMarkers(List<(WorldPos Where, string Label)> markers, Func<TextKey, string> texts)
    {
        var content = _session.StoryContent;
        foreach (var side in _sides.All)
        {
            if (content.IndexOf(side.Id) is var i && i < 0 || content.Steps[i].Start is not { } start) continue;
            // a figure who phoned stays on the map until the player drops by
            if (!_session.SideFollowUps.IsCalled(_me, side.Id)
                && (_session.Story.IsDone(_me, side.Id) || !_session.SideSightings.Known(_me, side.Id, s => _session.Story.IsDone(_me, s)))) continue;
            markers.Add((new WorldPos(start.X, start.Y), texts(new TextKey(content.Steps[i].Title))));
        }
    }
}
