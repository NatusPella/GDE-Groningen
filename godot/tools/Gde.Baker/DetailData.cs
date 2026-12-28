namespace Gde.Baker;

/// <summary>Data of the JavaScript game that only the bake needs (ADR 0112): the invented names of cafes and snack bars
/// (horecanamen.js, same order as the index in horecazaken.json) and the barriers of the closed roads (roadclosuresdata.js:
/// place, angle of the road and width of the carriageway).</summary>
internal sealed partial class DetailParts
{
    private readonly record struct Barrier(double X, double Y, double Angle, double Width);

    private static readonly string[] HorecaNames =
    [
        "Café De Lallende Koe", "Kroeg 't Scheve Toorntje", "Eetcafé De Vette Klomp", "Café Kon Minder", "Café De Natte Fiets", "Bar Moi & Proost",
        "Café 't Kolde Bakkie", "Café De Dikke Duif", "Eetcafé De Zatte Eierbal", "Café 't Lekke Bandje", "Café De Stoere Stadjer", "Bar 't Natte Peerd",
        "Eetcafé Mien Bakkie", "Café De Wiebelkruk", "Nachtcafé De Uil van Half Vier", "Café 't Kniepertje", "Café De Scheve Wind", "Kroeg De Gebroken Hark",
        "Café 't Halve Uurtje", "Bar De Vlotte Veenkolonist", "Café De Gladde Dijk", "Kroeg 't Zachte Eitje", "Café De Zoute Mus", "Bar 't Hoge Woord",
        "Restaurant De Gouden Pol", "Eetgenot De Rode Pan", "Restaurant 't Warme Nest", "Bistro De Schone Slaper", "Restaurant De Zilte Mosterd", "Eethuis Het Volle Bord",
        "Restaurant De Trage Kok", "Bistro 't Lekkere Hoekje", "Restaurant De Verse Wierde", "Eethuis bij Tante Pien", "Restaurant De Blije Boer", "Bistro De Zachte Zoen",
        "Restaurant De Houten Lepel", "Eetcafé De Goede Buur", "Restaurant Het Zoete Water", "Restaurant De Stille Schuur", "Bistro De Dikke Pan", "Restaurant 't Groene Bruggetje",
        "Eethuis De Handige Hap", "Restaurant De Vlijtige Vis", "Snackbar De Knapperige Kip", "Snackbar 't Hete Vet", "Snackbar De Dubbele Friet", "Snackbar De Gouden Frikandel",
        "Snackbar Het Vette Hoekje", "Frietkot De Zoute Zak", "Snackbar Mayo & Meer", "Snackbar De Rappe Rol", "Snackbar 't Krokante Hoekje", "Snackbar De Schone Schaal",
        "Snackbar Hap Hap Hoera", "Friethuis De Gele Gloed", "Snackbar De Kroketkoning", "Snackbar De Late Friet", "IJssalon De Koude Koe", "IJssalon 't Zoete Zomertje",
        "IJssalon De Natte Lik", "IJssalon Hoorntje Hoger", "IJssalon De Zachte Bol", "IJssalon De Zomerse Schep",
    ];

    private static readonly Barrier[] Barriers =
    [
        new(605.89, -89.25, -0.6, 4), new(714.61, -12.31, -0.52, 4), new(385.24, 541.35, -0.43, 4), new(-513.43, -505.25, -2.1, 4),
        new(1083.7, -3132.02, -0.63, 4), new(-425.86, 799.92, 2.96, 4), new(-453.1, 805.85, -0.29, 4), new(-85.54, 584.88, -0.01, 4),
        new(264.03, 321.81, -0.41, 4), new(477.34, 470.73, 2.92, 4), new(-140.18, 923.08, 3.01, 4), new(-197.93, 928.7, -0.06, 4),
        new(-173.76, 954.86, 3.09, 4), new(-196.68, 956, -0.05, 4), new(-199.4, -1755.7, 2.13, 4), new(-255.05, -324.64, 2.51, 4),
        new(-255.73, 917.92, 2.01, 4), new(-281.68, -313.94, 0.98, 4), new(-323.71, 404.13, -1.48, 4), new(-384.63, 76.26, -0.48, 4),
        new(-677.3, 706.06, 1.64, 4), new(-678.1, 82.98, 1.58, 4), new(-686.22, 587.15, -1.48, 4), new(-73.45, 99.63, 2.7, 4),
        new(1011.96, 115.01, -0.69, 4), new(1015.63, 188.13, -0.65, 4), new(1025.64, 180.5, 2.48, 4), new(1086.79, -138.2, -0.58, 4),
        new(1167.99, -188.52, 2.61, 4), new(1241.3, 425.08, -0.8, 4), new(1272.99, 966.63, 2.64, 4), new(1293.01, 961.66, -2.07, 4),
        new(165.83, -2777.23, -3.13, 4), new(1437.89, 827.13, 1.03, 4), new(1448.17, 817.49, 1.02, 4), new(1594.55, 384.45, 0.79, 4),
        new(1605.34, 373.68, 0.78, 4), new(1691.74, 390.86, 0.76, 4), new(1712.89, -443.06, -2.07, 4), new(1715.59, 392.57, -2.38, 4),
        new(1702.96, 380.37, 0.77, 4), new(1730.35, 383.4, -2.37, 4), new(1714.77, 368.16, 0.77, 4), new(1743.63, 373.89, -2.39, 4),
        new(1725.6, 357.02, 0.75, 4), new(1754.5, 362.66, -2.38, 4), new(1736.61, 345.62, 0.76, 4), new(1917.89, 105.83, 1.09, 4),
        new(1934.15, 732.31, -0.25, 4), new(1947.54, 728.83, 2.88, 4), new(1940.79, 135.24, 2.66, 4), new(190.55, -2613.36, 1.15, 4),
        new(228.18, -2716.41, -1.82, 4), new(2275.69, 1257.82, -1.84, 4), new(289.73, -319.67, 0.85, 4), new(438.58, -367.56, -0.85, 4),
        new(480.26, -471.05, -0.9, 4), new(527.09, -521.51, 3.01, 4), new(561.03, -14.24, 2.63, 4), new(632.17, -212.15, -0.73, 4),
        new(654.59, -476.94, -0.89, 4), new(652.81, -236.41, 1.79, 4), new(818.36, 149.52, 2.58, 4), new(825.25, 149, 2.79, 4),
        new(826.67, 589.85, 2.37, 4), new(881.55, 395.49, 2.75, 4), new(6.12, -117.29, 1.18, 4), new(907.81, -1705.9, -1.23, 3),
        new(692.47, -67.69, -2.07, 4), new(-89.16, -1962.66, 1.87, 6.5), new(-93.84, -1948.84, -1.24, 6.5),
    ];
}
