using System.Text.Json;
using static Gde.Baker.Models.Kits.KitBuilder;

namespace Gde.Baker.Models.Kits;

/// <summary>
/// landmarkGeometry of game/js/landmarkkit.js for the kit items of the province: the body builder and the sails of a
/// mill, the province detail on top, the lean of a tower, and the model as hero_export.mjs stored it.
/// </summary>
internal sealed partial class RegionKits : IModelPackage
{
    // Only kinds whose frozen models come out the same are listed.
    private static readonly string[] Kinds =
        ["church", "chapel", "mill", "tower", "castle", "factory", "silo", "farm", "flat", "museum", "school", "station", "fort", "sluis"];

    public void Register(ModelRegistry registry)
    {
        foreach (var kind in Kinds) registry.Add("kit:" + kind, Build);
    }

    private static Framing.Model Build(JsonElement input)
    {
        var p = new KitParams(input.GetProperty("p"));
        var full = !(input.TryGetProperty("far", out var far) && far.ValueKind == JsonValueKind.True);
        var body = new KitBuilder(full);
        var sails = new KitBuilder(full, 1);
        var kit = p.Str("kit");
        var wip = kit == "mill" && p.Str("mstyle") == "wipmolen";
        (double X0, double X1, double Hz) lean = default;
        V3 sailsAt = default;
        if (kit == "fort") Fort(body);
        else if (kit == "sluis") Sluis(body, p);
        else if (wip) sailsAt = WipMill(body, sails, p);
        else if (kit == "church") lean = Church(body, p);
        else if (kit == "mill") sailsAt = Mill(body, sails, p);
        else if (kit == "tower") Tower(body, p);
        else if (kit == "borg") Borg(body, p);
        else if (kit == "farm") Farm(body, p);
        else if (kit == "industry") Industry(body, p);
        else if (kit == "flat") Flat(body, p);
        else if (kit == "hall") Hall(body, p);
        else throw new InvalidDataException("unknown kit " + kit);
        if (p.Flag("prov") && kit is not ("fort" or "sluis") && !wip) ProvinceDetail(body, sails, p);
        return Model(body, sails, sailsAt, kit == "church" ? p.Num("lean") : 0, lean);
    }

    private static Framing.Model Model(KitBuilder body, KitBuilder sails, V3 sailsAt, double lean, (double X0, double X1, double Hz) box)
    {
        var model = new Framing.Model();
        void Add(KitBuilder b, int group, V3 offset, bool leaning)
        {
            foreach (var t in b.Triangles(group))
            {
                foreach (var corner in (ReadOnlySpan<V3>)[t.A, t.B, t.C])
                {
                    float x = (float)corner.X, y = (float)corner.Y, z = (float)corner.Z;
                    if (leaning && x >= box.X0 && x < box.X1 && Math.Abs(z) <= box.Hz) z = (float)(z + (double)y * lean);
                    model.Pos.Add((float)(x + offset.X));
                    model.Pos.Add((float)(y + offset.Y));
                    model.Pos.Add((float)(z + offset.Z));
                }
                // the game's builder keeps a colour as linear bytes; only its glass group is a surface of its own
                model.Col.Add(Colour.Pack(Colour.Stored(t.Colour), group == KitBuilder.Glass ? 2 : 0));
            }
        }
        for (var group = 0; group < 3; group++) Add(body, group, default, lean != 0);
        Add(sails, 0, sailsAt, false);
        return model;
    }
}
