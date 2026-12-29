using CalculoMental.Domain.Comun;
using CalculoMental.Domain.Sesiones;

namespace CalculoMental.Domain.Aprendizaje;

/// <summary>
/// Qué habilidad practica cada nivel de cada reto. Los rangos con números parecidos la comparten:
/// quien ya domina 32 + 5 no tiene que demostrarlo otra vez con 62 + 5.
/// Los identificadores se guardan con el progreso del niño: se pueden añadir, pero no cambiar.
/// </summary>
public static class CatalogoHabilidades
{
    private static readonly Dictionary<TipoReto, SkillId[]> PorReto = Enum.GetValues<TipoReto>().ToDictionary(r => r, Habilidades);

    public static SkillId De(TipoReto reto, NivelDificultad nivel)
    {
        ArgumentNullException.ThrowIfNull(nivel);

        return PorReto.TryGetValue(reto, out var habilidades)
            ? habilidades[nivel.Valor - NivelDificultad.Minimo]
            : throw new ExcepcionDeDominio($"El reto '{reto}' no existe.");
    }

    /// <summary>Si se responde tocando una de dos o tres opciones: ahí se acierta sin saber mucho más que tecleando.</summary>
    public static bool SeEligeEntreOpciones(SkillId habilidad) => PorReto[TipoReto.Duelo].Contains(habilidad);

    private static SkillId[] Habilidades(TipoReto reto) => reto switch
    {
        TipoReto.AmigosDel10 => Niveles("complemento-10", "facil", "directo", "primer-termino", "como-resta", "mezcla"),
        TipoReto.Dobles => Niveles("dobles", "hasta-5", "hasta-10", "casi-dobles", "casi-dobles-al-reves", "mezcla"),
        TipoReto.PuntosRelampago => Niveles("puntos", "hasta-5", "hasta-10", "dos-grupos", "faltan-para-10", "hasta-20"),
        TipoReto.Balanza => Niveles("balanza", "un-numero", "hasta-10", "llegar-a-10", "uno-mas-uno-menos", "hasta-20"),
        TipoReto.Duelo => Niveles("duelo", "puntos", "dos-cifras", "suma-y-numero", "dos-sumas", "con-restas"),
        TipoReto.Maquina => Niveles("maquina", "cambia-1-o-2", "cambia-de-3-a-5", "que-entro", "hasta-20", "mezcla"),
        TipoReto.SumasHasta10 => Niveles("suma-10", "contar-1-o-2", "contar-hasta-3", "directa", "sumando-que-falta", "mezcla"),
        TipoReto.SumasHasta20 => Niveles("suma-20", "decena-y-unidades", "al-9", "al-8-o-9", "pasar-decena", "mezcla"),
        TipoReto.RestasHasta10 => Niveles("resta-10", "contar-1-o-2", "desde-10", "directa", "sustraendo-que-falta", "mezcla"),
        TipoReto.RestasHasta20 => Niveles("resta-20", "quitar-unidades", "sin-cruzar", "cruzar-por-poco", "cruzar-decena", "mezcla"),

        TipoReto.SumasHasta30 or TipoReto.SumasHasta40 => ConRango("suma-30-40"),
        TipoReto.SumasHasta50 or TipoReto.SumasHasta70 or TipoReto.SumasHasta100 => ConRango("suma-50-100"),
        TipoReto.SumasHasta200 => ConRango("suma-200"),
        TipoReto.SumasHasta500 or TipoReto.SumasHasta1000 => ConRango("suma-500-1000"),

        TipoReto.RestasHasta30 or TipoReto.RestasHasta40 => ConRango("resta-30-40"),
        TipoReto.RestasHasta50 or TipoReto.RestasHasta70 or TipoReto.RestasHasta100 => ConRango("resta-50-100"),
        TipoReto.RestasHasta200 => ConRango("resta-200"),
        TipoReto.RestasHasta500 or TipoReto.RestasHasta1000 => ConRango("resta-500-1000"),

        _ => throw new InvalidOperationException($"Faltan las habilidades del reto {reto}."),
    };

    private static SkillId[] ConRango(string grupo) =>
        Niveles(grupo, "poco-sin-llevar", "poco-llevando", "exactas", "dos-numeros-sin-llevar", "dos-numeros-llevando");

    private static SkillId[] Niveles(string grupo, string uno, string dos, string tres, string cuatro, string cinco) =>
        [.. new[] { uno, dos, tres, cuatro, cinco }.Select(paso => new SkillId($"{grupo}-{paso}"))];
}
