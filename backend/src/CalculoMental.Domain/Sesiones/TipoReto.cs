namespace CalculoMental.Domain.Sesiones;

/// <summary>
/// Estrategia de cálculo mental que practica una sesión. En sumas y restas, cada rango es un reto
/// propio: el niño puede dominar «hasta 20» y estar empezando «hasta 100», así que cada uno guarda su nivel.
/// </summary>
public enum TipoReto
{
    AmigosDel10,   // complementos a 10:          7 + ? = 10
    Dobles,        // dobles y casi dobles:        6 + 6, 6 + 7

    // Sumas: el resultado no pasa del rango.
    SumasHasta10,  // 4 + 3
    SumasHasta20,  // pasar la decena por el 10:   8 + 5 = 8 + 2 + 3
    SumasHasta30,
    SumasHasta40,
    SumasHasta50,
    SumasHasta70,
    SumasHasta100, // 67 + 25
    SumasHasta200,
    SumasHasta500,
    SumasHasta1000, // 667 + 258

    // Restas: el número del que se parte no pasa del rango.
    RestasHasta10, // 9 - 4
    RestasHasta20, // restas apoyándose en el 10: 14 - 6 = 14 - 4 - 2
    RestasHasta30,
    RestasHasta40,
    RestasHasta50,
    RestasHasta70,
    RestasHasta100, // 92 - 25
    RestasHasta200,
    RestasHasta500,
    RestasHasta1000, // 925 - 258

    PuntosRelampago, // cuántos puntos se han encendido, sin tiempo para contarlos: 5 y 3
    Balanza,         // que los dos lados pesen igual: 8 + 5 = 10 + ?
    Duelo,           // cuál de los dos vale más: 8 + 5 o 11
    Maquina,         // qué les hace una máquina a los números: 6 → 8, 1 → 3, 4 → ?
}
