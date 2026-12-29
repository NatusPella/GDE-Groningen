using Godot;

namespace Gde.Game.Story;

/// <summary>
/// What stands at the edge of the world (game/js/edgescene.js), built across the way out: x is along the way back,
/// z across it, so whatever is at negative x stands further outside.
/// </summary>
internal static class EdgeProps
{
    public static Node3D Build(string edge)
    {
        var node = new Node3D();
        void Box(float x, float y, float z, float wide, float high, float deep, Color colour) => node.AddChild(new MeshInstance3D
        {
            Mesh = new BoxMesh { Size = new Vector3(wide, high, deep) }, Position = new Vector3(x, y, z),
            MaterialOverride = new StandardMaterial3D { AlbedoColor = colour, Roughness = 0.8f },
        });
        Color white = new(0.91f, 0.9f, 0.86f), red = new(0.78f, 0.21f, 0.17f), dark = new(0.16f, 0.17f, 0.19f),
            stone = new(0.55f, 0.56f, 0.58f), green = new(0.18f, 0.5f, 0.31f);
        // a boat lies across the channel, with a buoy on either side
        void Boat(Color hull)
        {
            var boat = ModelRegister.Extra("rondvaartboot", hull);
            boat.Position = new Vector3(-4, 0.2f, 0);
            node.AddChild(boat);
            Box(6, 0.8f, -12, 1, 1.6f, 1, red);
            Box(6, 0.8f, 12, 1, 1.6f, 1, red);
        }
        void Fog() => Box(-40, 12, 0, 4, 26, 220, new Color(0.85f, 0.87f, 0.9f));
        switch (edge)
        {
            case "duitsland":
                Box(-2, 1.4f, 4.5f, 2.2f, 2.8f, 2.2f, white);
                Box(-2, 3, 4.5f, 2.6f, 0.4f, 2.6f, red);
                for (var i = 0; i < 7; i++) Box(0, 1.1f, -3.5f + i, 0.2f, 0.25f, 1, i % 2 == 0 ? red : white);
                break;
            case "friesland":
                for (var i = 0; i < 7; i++) Box(0, 0.9f, -3.5f + i, 0.2f, 1.2f, 1, i % 2 == 0 ? red : white);
                Box(-2, 0.9f, 3, 0.6f, 1.8f, 0.6f, dark);
                Box(-2, 0.9f, -3, 0.6f, 1.8f, 0.6f, dark);
                Box(1, 0.6f, 5, 1.2f, 0.7f, 0.6f, white);
                break;
            case "drenthe":
                Box(0, 0.8f, -3, 2.5f, 1.6f, 1.2f, stone);
                Box(0, 0.8f, 0, 2.5f, 1.6f, 1.2f, stone);
                Box(0, 0.8f, 3, 2.5f, 1.6f, 1.2f, stone);
                Box(0, 2.2f, 0, 3.4f, 1.2f, 9, stone);
                break;
            case "schier":
                Boat(white);
                break;
            case "rottum":
                Box(-2, 1.6f, 0, 0.15f, 1.6f, 4, green);
                Box(6, 0.8f, -9, 1, 1.6f, 1, red);
                Box(6, 0.8f, 9, 1, 1.6f, 1, red);
                Fog();
                break;
            case "wad":
                Boat(red);
                Fog();
                break;
            case "lucht":
                Fog();
                break;
            default:
                Boat(dark);
                break;
        }
        return node;
    }
}
