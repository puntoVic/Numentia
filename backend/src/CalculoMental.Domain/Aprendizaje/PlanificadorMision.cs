using CalculoMental.Domain.Comun;
using CalculoMental.Domain.Sesiones;

namespace CalculoMental.Domain.Aprendizaje;

/// <summary>Un reto al que el niño ha jugado, con las respuestas que el dominio guardado todavía no incluye.</summary>
public sealed record RetoJugado(TipoReto Reto, int NumeroMayor, IReadOnlyList<RespuestaNueva> Nuevas);

/// <summary>De dónde sale un ejercicio de la misión y cuánto dibujo lo acompaña.</summary>
public sealed record EjercicioMision(TipoReto Reto, NivelDificultad Nivel, NivelApoyoVisual Apoyo);

/// <summary>
/// Elige los ejercicios de la misión de hoy: un poco de lo que más le cuesta, un poco de lo que dominaba y lleva días
/// sin tocar, y el resto de lo que ya le sale, para que la partida se pueda ganar. Solo decide: no cuenta respuestas.
/// </summary>
public sealed class PlanificadorMision(MotorBkt bkt, MotorAdaptativo adaptativo)
{
    public const int Ejercicios = 10;

    /// <summary>De lo que no domina.</summary>
    public const int MaximoDificiles = 4;

    /// <summary>De lo que dominaba y podría estar olvidando.</summary>
    public const int MaximoOlvidables = 3;

    /// <summary>Con esto sin practicar, una habilidad dominada vuelve a salir.</summary>
    public static readonly TimeSpan TiempoSinPracticar = TimeSpan.FromDays(4);

    /// <summary>Habilidades distintas de cada clase: con más, no practica ninguna lo bastante.</summary>
    private const int HabilidadesPorClase = 3;

    /// <summary>Lo que se le resiste sale, pero no se insiste.</summary>
    private const int MaximoDeLoQueSeLeResiste = 2;

    /// <param name="jugados">Retos a los que ha jugado: no sale nada de los demás.</param>
    /// <param name="guardadas">Dominio que guarda la tablet.</param>
    /// <param name="ahora">Momento actual.</param>
    public IReadOnlyList<EjercicioMision> Planificar(
        IReadOnlyList<RetoJugado> jugados,
        IReadOnlyList<SkillMastery> guardadas,
        DateTimeOffset ahora)
    {
        ArgumentNullException.ThrowIfNull(jugados);
        ArgumentNullException.ThrowIfNull(guardadas);

        var practicadas = Practicadas(jugados, guardadas, ahora);
        if (practicadas.Count == 0)
        {
            throw new ExcepcionDeDominio("Todavía no ha practicado nada con lo que preparar una misión.");
        }

        // Las dominadas más recientes son las que mejor le salen. Quien aún no domina ninguna también juega: se
        // toma como fácil la que mejor lleva.
        var dominadas = practicadas.Where(p => bkt.EstaDominada(p.Estado)).OrderByDescending(p => p.Estado.PracticadaEn).ToList();
        if (dominadas.Count == 0)
        {
            dominadas.Add(practicadas.MaxBy(p => p.Estado.Dominio)!);
        }

        var olvidables = dominadas
            .Where(p => ahora - p.Estado.PracticadaEn >= TiempoSinPracticar)
            .Reverse()
            .Take(MaximoOlvidables)
            .ToList();
        var faciles = dominadas.Except(olvidables).Take(HabilidadesPorClase).ToList();
        if (faciles.Count == 0)
        {
            faciles = olvidables;
        }

        return [.. Ordenar(Dificiles([.. practicadas.Except(dominadas)]), olvidables, faciles).Select(p => p.AEjercicio(bkt))];
    }

    private List<Practicada> Practicadas(IReadOnlyList<RetoJugado> jugados, IReadOnlyList<SkillMastery> guardadas, DateTimeOffset ahora)
    {
        // Lo que hay guardado, más las respuestas que esperan en la tablet, con las mismas reglas que en una partida.
        var dominio = guardadas.DistinctBy(g => g.SkillId).ToDictionary(g => g.SkillId);
        foreach (var jugado in jugados)
        {
            var plan = adaptativo.Planificar(jugado.Reto, jugado.NumeroMayor, nivel: null, jugado.Nuevas, [.. dominio.Values], ahora);
            foreach (var actualizada in plan.Actualizadas)
            {
                dominio[actualizada.SkillId] = actualizada;
            }
        }

        // Varios rangos comparten habilidad («hasta 50» y «hasta 100»): sale del más pequeño al que haya jugado.
        var practicadas = new Dictionary<SkillId, Practicada>();
        foreach (var jugado in jugados.OrderBy(j => j.NumeroMayor))
        {
            for (var nivel = NivelDificultad.Minimo; nivel <= NivelDificultad.Maximo; nivel++)
            {
                var habilidad = CatalogoHabilidades.De(jugado.Reto, new NivelDificultad(nivel));
                if (dominio.TryGetValue(habilidad, out var estado) && estado.Respuestas > 0)
                {
                    practicadas.TryAdd(habilidad, new Practicada(estado, jugado, new NivelDificultad(nivel)));
                }
            }
        }

        return [.. practicadas.Values];
    }

    /// <summary>Hasta tres habilidades sin dominar, de menor a mayor dominio, y como mucho una de las que se le resisten.</summary>
    private List<Practicada> Dificiles(IReadOnlyList<Practicada> sinDominar)
    {
        var porDominio = sinDominar.OrderBy(p => p.Estado.Dominio).ToList();
        var seLeResiste = porDominio.Find(p => bkt.SeLeResiste(p.Estado));
        var elegidas = porDominio
            .Where(p => !bkt.SeLeResiste(p.Estado))
            .Take(HabilidadesPorClase - (seLeResiste is null ? 0 : 1))
            .ToList();
        if (seLeResiste is null)
        {
            return elegidas.Count == 0 ? [] : Repartir(elegidas, MaximoDificiles);
        }

        return elegidas.Count == 0
            ? [.. Enumerable.Repeat(seLeResiste, MaximoDeLoQueSeLeResiste)]
            : Repartir([.. elegidas, seLeResiste], MaximoDificiles);
    }

    /// <summary>
    /// Empieza con dos que no son difíciles y termina con una fácil, y nunca salen dos difíciles seguidas:
    /// así un fallo queda siempre entre dos ejercicios que le salen.
    /// </summary>
    private static List<Practicada> Ordenar(List<Practicada> dificiles, List<Practicada> olvidables, List<Practicada> faciles)
    {
        var sinDificultad = Repartir(faciles, Ejercicios - dificiles.Count - olvidables.Count);
        var intermedias = new Queue<Practicada>([.. olvidables, .. sinDificultad.Skip(2)]);
        var pendientes = new Queue<Practicada>(dificiles);

        var orden = new List<Practicada> { sinDificultad[0] };
        while (orden.Count < Ejercicios - 1)
        {
            var tocaDificil = orden.Count % 2 == 0 && pendientes.Count > 0;
            orden.Add(tocaDificil ? pendientes.Dequeue() : intermedias.Dequeue());
        }

        orden.Add(sinDificultad[1]);
        return orden;
    }

    private static List<Practicada> Repartir(List<Practicada> habilidades, int cuantos) =>
        [.. Enumerable.Range(0, cuantos).Select(i => habilidades[i % habilidades.Count])];

    private sealed record Practicada(SkillMastery Estado, RetoJugado Jugado, NivelDificultad Nivel)
    {
        public EjercicioMision AEjercicio(MotorBkt bkt) => new(Jugado.Reto, Nivel, bkt.Apoyo(Estado, Jugado.NumeroMayor));
    }
}
