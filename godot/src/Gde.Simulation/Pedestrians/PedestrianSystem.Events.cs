using Gde.Core;

namespace Gde.Pedestrians;

/// <summary>The daily events and the crowds: standing figures who now and then say something.</summary>
public sealed partial class PedestrianSystem
{
    private const int MaxCrowds = 8;
    private const double BubbleReach = 16, BubbleSeconds = 4.2;

    // vignette numbers above the fixed scenes: first the day events, then the crowds
    private static int EventSpot(int e) => Vignettes.Spots.Length + e;
    private static int CrowdSpot(int c) => Vignettes.Spots.Length + DayEvents.All.Length + c;

    private readonly string?[] _crowds = new string?[MaxCrowds];
    private readonly WorldPos[] _crowdAt = new WorldPos[MaxCrowds];
    private readonly bool[] _eventOn = new bool[DayEvents.All.Length];
    private readonly WorldPos[] _ring = new WorldPos[Crowds.Max];
    private long _bubbleAt;

    private void ManageDayEvents(SimContext context)
    {
        if (_life is null) return;
        for (var e = 0; e < DayEvents.All.Length; e++)
        {
            var what = DayEvents.All[e];
            var (px, py) = _life.Places[what.Place];
            double x = px + what.Dx, y = py + what.Dy;
            NearestPlayer(x, y, out var d);
            var want = d < (_eventOn[e] ? Vignettes.RemoveRadius : Vignettes.ActivateRadius) + what.Radius
                ? DayEvents.Count(what, _environment.Day, _environment.Hour, _environment.Wetness) : 0;
            if (_eventOn[e] == want > 0) continue;
            if (want == 0)
            {
                RemoveScene(EventSpot(e));
                _eventOn[e] = false;
                continue;
            }
            var random = new DeterministicRandom((ulong)(_environment.Day * 31 + e + 1));
            for (var k = 0; k < want; k++)
            {
                var angle = random.NextDouble() * Math.PI * 2;
                var reach = Math.Sqrt(random.NextDouble()) * what.Radius;
                if (!Figure(EventSpot(e), x + Math.Cos(angle) * reach, y + Math.Sin(angle) * reach, angle + Math.PI, what.Pose, context)) break;
                _eventOn[e] = true;
            }
        }
        DayBubbles(context);
    }

    private bool Figure(int spot, double x, double y, double heading, Pose pose, SimContext context)
    {
        var figures = 0;
        for (var i = 0; i < _high; i++)
            if (_alive[i] && _vignette[i] >= Vignettes.Spots.Length)
                figures++;
        if (figures >= DayEvents.MaxFigures + Crowds.Max) return false;
        var slot = Allocate();
        if (slot < 0) return false;
        Dress(slot, AgeGroup.Adult, Role.Vignette, x, y, context);
        (_x[slot], _y[slot], _heading[slot]) = (x, y, heading);
        (_vignette[slot], _mood[slot], _pose[slot]) = (spot, Mood.Stand, pose);
        return true;
    }

    // at most one new bubble every few seconds, by somebody at an event close to a player
    private void DayBubbles(SimContext context)
    {
        if (context.Tick < _bubbleAt) return;
        _bubbleAt = context.Tick + Ticks(3);
        for (var p = 0; p < _players; p++)
        {
            var count = 0;
            var pick = -1;
            for (var i = 0; i < _high; i++)
            {
                var e = _alive[i] ? _vignette[i] - Vignettes.Spots.Length : -1;
                if (e < 0 || e >= DayEvents.All.Length || _lineUntil[i] > context.Tick || Sq(_x[i] - _px[p]) + Sq(_y[i] - _py[p]) > BubbleReach * BubbleReach) continue;
                if (context.Random.Below(++count) == 0) pick = i;
            }
            if (pick < 0) continue;
            var what = DayEvents.All[_vignette[pick] - Vignettes.Spots.Length].Id;
            var lines = _life!.Events[what];
            var n = context.Random.Below(lines.Lines.Length + lines.Extra.Length);
            var line = n < lines.Lines.Length ? lines.Lines[n] : lines.Extra[n - lines.Lines.Length];
            Say(pick, line, context, BubbleSeconds);
            context.Publish(new DayEventSpoke(what, new WorldPos(_x[pick], _y[pick]), line));
        }
    }

    private void GatherCrowd(CrowdRequested request, SimContext context)
    {
        if (Array.IndexOf(_crowds, request.Key) >= 0) return;
        var c = Array.IndexOf(_crowds, null);
        if (c < 0) return;
        var n = Crowds.Ring(request.Centre, request.Radius, request.Count, Crowds.Seed(request.Key), null, _ring, request.Small ? 2 : Crowds.Min);
        for (var k = 0; k < n; k++)
        {
            var at = _ring[k];
            if (!Figure(CrowdSpot(c), at.X, at.Y, Math.Atan2(request.Centre.Y - at.Y, request.Centre.X - at.X), k % 3 == 0 && !request.Small ? Pose.Photo : Pose.Watch, context)) break;
            (_crowds[c], _crowdAt[c]) = (request.Key, request.Centre);
        }
    }

    private void CheerCrowd(string key, SimContext context)
    {
        var c = Array.IndexOf(_crowds, key);
        if (c < 0) return;
        for (var i = 0; i < _high; i++)
            if (_alive[i] && _vignette[i] == CrowdSpot(c) && _mood[i] == Mood.Stand)
                _pose[i] = context.Random.Below(3) == 0 ? Pose.HandsUp : Pose.Clap;
    }

    private void DismissCrowd(string key)
    {
        var c = Array.IndexOf(_crowds, key);
        if (c < 0) return;
        RemoveScene(CrowdSpot(c));
        _crowds[c] = null;
    }

    // a crowd nobody is near goes home
    private void ManageCrowds()
    {
        for (var c = 0; c < MaxCrowds; c++)
        {
            if (_crowds[c] is not { } key) continue;
            NearestPlayer(_crowdAt[c].X, _crowdAt[c].Y, out var d);
            if (d > DespawnRadius) DismissCrowd(key);
        }
    }

    private void ResetLife()
    {
        Array.Clear(_talks);
        Array.Clear(_talkAt);
        Array.Clear(_crowds);
        Array.Clear(_eventOn);
        Array.Fill(_taken, -1);
        Array.Fill(_recentTalk, -1);
        _bubbleAt = 0;
    }
}
